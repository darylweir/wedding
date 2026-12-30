DB_CONTAINER_NAME ?= wedding-postgres
DB_VOLUME_NAME ?= wedding_postgres_data
DB_PORT ?= 5432
POSTGRES_USER ?= wedding_user
POSTGRES_PASSWORD ?=
POSTGRES_DB ?= wedding_site
POSTGRES_IMAGE ?= postgres:16

.PHONY: db-up db-create db-down db-start db-stop db-logs db-shell db-reset

# Start the existing container if there is one, otherwise create it.
# Run db-down first to apply changed settings such as DB_PORT.
db-up:
	@if docker container inspect $(DB_CONTAINER_NAME) >/dev/null 2>&1; then \
		echo "Starting existing container $(DB_CONTAINER_NAME)"; \
		docker start $(DB_CONTAINER_NAME); \
	else \
		$(MAKE) --no-print-directory db-create; \
	fi

db-create:
	@if [ -z "$(POSTGRES_PASSWORD)" ]; then \
		echo "POSTGRES_PASSWORD is required."; \
		echo "Usage: make db-up POSTGRES_PASSWORD='your-strong-password'"; \
		exit 1; \
	fi
	@if [ "$(POSTGRES_PASSWORD)" = "postgres" ] || [ "$(POSTGRES_PASSWORD)" = "password" ] || [ "$(POSTGRES_PASSWORD)" = "123456" ]; then \
		echo "POSTGRES_PASSWORD is too weak. Pick a stronger password."; \
		exit 1; \
	fi
	docker run --name $(DB_CONTAINER_NAME) \
		-e POSTGRES_USER=$(POSTGRES_USER) \
		-e POSTGRES_PASSWORD=$(POSTGRES_PASSWORD) \
		-e POSTGRES_DB=$(POSTGRES_DB) \
		-p $(DB_PORT):5432 \
		-v $(DB_VOLUME_NAME):/var/lib/postgresql/data \
		-d $(POSTGRES_IMAGE)

db-down:
	docker rm -f $(DB_CONTAINER_NAME)

db-start:
	docker start $(DB_CONTAINER_NAME)

db-stop:
	docker stop $(DB_CONTAINER_NAME)

db-logs:
	docker logs $(DB_CONTAINER_NAME)

db-shell:
	docker exec -it $(DB_CONTAINER_NAME) psql -U $(POSTGRES_USER) -d $(POSTGRES_DB)

db-reset:
	docker rm -f $(DB_CONTAINER_NAME) || true
	docker volume rm $(DB_VOLUME_NAME) || true
