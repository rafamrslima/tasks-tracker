package main

import (
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kanban/backend/internal/config"
	"github.com/kanban/backend/internal/db"
	"github.com/kanban/backend/internal/handlers"
	"github.com/kanban/backend/internal/middleware"
	"github.com/kanban/backend/internal/repository"
	"github.com/kanban/backend/internal/service"
)

func main() {
	cfg := config.Load()

	pool, err := db.Connect(cfg.DSN())
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer pool.Close()

	if err := db.RunMigrations(pool, "./migrations"); err != nil {
		log.Fatalf("failed to run migrations: %v", err)
	}

	taskRepo := repository.NewTaskRepository(pool)
	historyRepo := repository.NewHistoryRepository(pool)
	taskSvc := service.NewTaskService(pool, taskRepo, historyRepo)
	taskHandler := handlers.NewTaskHandler(taskSvc)

	r := gin.New()
	r.Use(gin.Logger())
	r.Use(gin.Recovery())
	r.Use(middleware.CORS())

	r.GET("/health", func(c *gin.Context) {
		if err := pool.Ping(c.Request.Context()); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unhealthy"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	v1 := r.Group("/api/v1")
	taskHandler.RegisterRoutes(v1)

	log.Printf("Server starting on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("failed to start server: %v", err)
	}
}
