APP_NAME=zoo-api

.PHONY: run build tidy up down logs

run:
	go run ./cmd/api

build:
	go build -o bin/$(APP_NAME) ./cmd/api

tidy:
	go mod tidy

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f api postgres

