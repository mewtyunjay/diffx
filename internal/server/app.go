package server

import (
	"context"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"sync"

	frontendassets "diffx/frontend"
	"diffx/internal/ai"
	githubservice "diffx/internal/github"
	"diffx/internal/gitstatus"
	"diffx/internal/userconfig"
)

type FrontendConfig struct {
	Dev        bool
	WorkingDir string
	DevURL     string
	FontFamily string
}

type Config struct {
	Workspace gitstatus.WorkspaceTarget
	Frontend  FrontendConfig
	Review    ReviewConfig
	Logger    *slog.Logger
}

type AppConfig struct {
	FontFamily string `json:"fontFamily,omitempty"`
}

type ReviewConfig struct {
	Enabled bool
}

type ReviewState struct {
	Enabled           bool   `json:"enabled"`
	AcceptingFeedback bool   `json:"acceptingFeedback"`
	Submitted         bool   `json:"submitted"`
	Closed            bool   `json:"closed"`
	Reason            string `json:"reason"`
}

type App struct {
	service           *gitstatus.Service
	githubService     *githubservice.Service
	pullRequestReview *pullRequestReview
	aiService         *ai.Service
	repoEvents        *repoEventHub
	repoWatcher       *repoWatcher
	reviewFeedback    *reviewFeedbackCoordinator
	userConfigStore   userconfig.Store
	appConfig         AppConfig
	assets            fs.FS
	indexHTML         []byte
	fileSrv           http.Handler
	frontendHandler   http.Handler
	frontendCloser    func() error
	logger            *slog.Logger
	closeOnce         sync.Once
	closeErr          error
}

func New(cfg Config) (*App, error) {
	if shouldUseFrontendDev(cfg.Frontend) {
		frontendHandler, frontendCloser, err := newFrontendDevServer(cfg.Frontend)
		if err != nil {
			return nil, err
		}

		app, err := newApp(cfg, newRepoEventHub())
		if err != nil {
			_ = frontendCloser()
			return nil, err
		}

		app.frontendHandler = frontendHandler
		app.frontendCloser = frontendCloser
		return app, nil
	}

	assets, err := loadAssets(frontendassets.Dist)
	if err != nil {
		return nil, err
	}

	return newWithAssetFS(cfg, assets)
}

func newWithAssets(cfg Config, embeddedAssets fs.FS) (*App, error) {
	assets, err := fs.Sub(embeddedAssets, "dist")
	if err != nil {
		return nil, err
	}

	return newWithAssetFS(cfg, assets)
}

func newWithAssetFS(cfg Config, assets fs.FS) (*App, error) {
	indexHTML, err := fs.ReadFile(assets, "index.html")
	if err != nil {
		return nil, err
	}

	app, err := newApp(cfg, newRepoEventHub())
	if err != nil {
		return nil, err
	}

	app.assets = assets
	app.indexHTML = indexHTML
	app.fileSrv = http.FileServerFS(assets)

	return app, nil
}

func (a *App) Handler() http.Handler {
	mux := http.NewServeMux()
	a.registerRoutes(mux)
	handler := a.suppressRepoWatcherGitEventsMiddleware(mux)
	if a.logger != nil {
		return a.logAPIMiddleware(handler)
	}

	return handler
}

func (a *App) Close() error {
	a.closeOnce.Do(func() {
		var errs []error
		if a.repoWatcher != nil {
			errs = append(errs, a.repoWatcher.Close())
		}
		if a.repoEvents != nil {
			errs = append(errs, a.repoEvents.Close())
		}
		if a.frontendCloser != nil {
			errs = append(errs, a.frontendCloser())
		}
		if a.reviewFeedback != nil {
			a.reviewFeedback.Close()
		}

		a.closeErr = errors.Join(errs...)
	})

	return a.closeErr
}

func newApp(cfg Config, repoEvents *repoEventHub) (*App, error) {
	logger := cfg.Logger
	userConfigStore, err := userconfig.NewDefaultStore()
	if err != nil {
		_ = repoEvents.Close()
		return nil, err
	}

	watcher, err := newRepoWatcher(cfg.Workspace, repoEvents, userConfigStore.LogDir(), loggerWithComponent(logger, "watcher"))
	if err != nil {
		_ = repoEvents.Close()
		return nil, err
	}

	aiService, err := ai.NewService(cfg.Workspace.RepoRoot, cfg.Workspace.ScopePath, loggerWithComponent(logger, "agent"))
	if err != nil {
		_ = repoEvents.Close()
		_ = watcher.Close()
		return nil, err
	}

	service := gitstatus.NewService(cfg.Workspace.RepoRoot, cfg.Workspace.ScopePath, loggerWithComponent(logger, "git"))
	githubService := githubservice.NewService(cfg.Workspace.RepoRoot, loggerWithComponent(logger, "github"))

	return &App{
		service:           service,
		githubService:     githubService,
		pullRequestReview: newPullRequestReview(githubService, service),
		aiService:         aiService,
		repoEvents:        repoEvents,
		repoWatcher:       watcher,
		logger:            loggerWithComponent(logger, "api"),
		userConfigStore:   userConfigStore,
		reviewFeedback: newReviewFeedbackCoordinator(
			cfg.Review.Enabled,
		),
		appConfig: AppConfig{
			FontFamily: cfg.Frontend.FontFamily,
		},
	}, nil
}

func (a *App) ReviewModeEnabled() bool {
	if a.reviewFeedback == nil {
		return false
	}

	return a.reviewFeedback.Enabled()
}

func (a *App) SubmitReviewFeedback(feedback ReviewFeedback) error {
	if a.reviewFeedback == nil {
		return ErrReviewFeedbackDisabled
	}

	return a.reviewFeedback.Submit(feedback)
}

func (a *App) WaitForReviewFeedback(ctx context.Context) (ReviewFeedback, error) {
	if a.reviewFeedback == nil {
		return ReviewFeedback{}, ErrReviewFeedbackDisabled
	}

	return a.reviewFeedback.Wait(ctx)
}

func (a *App) ReviewState() ReviewState {
	if a.reviewFeedback == nil {
		return ReviewState{
			Enabled:           false,
			AcceptingFeedback: false,
			Submitted:         false,
			Closed:            false,
			Reason:            "disabled",
		}
	}

	state := a.reviewFeedback.State()
	reason := "inactive"
	switch {
	case !state.Enabled:
		reason = "disabled"
	case state.AcceptingFeedback:
		reason = "active"
	case state.Submitted:
		reason = "submitted"
	case state.Closed:
		reason = "closed"
	}

	return ReviewState{
		Enabled:           state.Enabled,
		AcceptingFeedback: state.AcceptingFeedback,
		Submitted:         state.Submitted,
		Closed:            state.Closed,
		Reason:            reason,
	}
}

func (a *App) frontend() http.Handler {
	if a.frontendHandler != nil {
		return a.frontendHandler
	}

	return a.staticHandler()
}
