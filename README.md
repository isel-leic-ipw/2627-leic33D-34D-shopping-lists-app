# Shopping Lists App

A web application (REST API and server-rendered Web Site) for creating and managing shopping lists, developed for the APW (Web Programming and Architecture) course at ISEL (LEIC 33D/34D, 2026/27).

## Features

- Create a user via the REST API.
- Authenticate API requests with a Bearer API token.
- Authenticate Web Site requests with HTTP Basic Authentication (username and password), with login and logout.
- Get all shopping lists, and get, create, edit, and remove a shopping list.
- Add, update (partially), and remove items from a shopping list.
- JSON REST API under `/api` with CORS enabled.
- Server-rendered Web Site under `/` built with Handlebars (`hbs`) views and partials.
- Pluggable data persistence supporting **Elasticsearch** (default) or **in-memory** storage via environment configuration.
- Each user only accesses their own shopping lists.

## Application Resources

### Web API (`/api`)

All API requests and responses use JSON format.

- `/api/users`
  - `POST` — Create a user (no authentication required)
- `/api/lists`
  - `GET` — Get all shopping lists
  - `POST` — Create a shopping list
- `/api/lists/:id`
  - `GET` — Get a specific shopping list
  - `PUT` — Edit a shopping list
  - `DELETE` — Remove a shopping list
- `/api/lists/:id/items`
  - `POST` — Create an item in a shopping list
- `/api/lists/:id/items/:itemId`
  - `PATCH` — Partial update of an item in a shopping list
  - `DELETE` — Remove an item from a shopping list

### Web Site (`/`)

Server-rendered HTML interface using `hbs` Express with Bootstrap 5:

- `GET /` — Home page (public)
- `GET /login` — Triggers the Basic Auth challenge and redirects to `/lists` on success
- `POST /logout` — Responds `401` and renders the logged-out home page, so the browser discards the credentials
- `GET /lists` — List all shopping lists
- `POST /lists` — Create a new shopping list
- `GET /lists/create` — Form to create a new shopping list
- `GET /lists/:id` — Shopping list details and items
- `GET /lists/:id/edit` — Form to edit a shopping list
- `PUT /lists/:id` — Update a shopping list (using client-side fetch)
- `POST /lists/:id/delete` — Delete a shopping list (TODO: implement client-side fetch with DELETE method)
- `POST /lists/:id/items` — Add an item to a shopping list
- `POST /lists/:id/items/:itemId/patch` — Update an item in a shopping list (TODO: implement client-side fetch with PATCH method)
- `POST /lists/:id/items/:itemId/delete` — Remove an item from a shopping list (TODO: implement client-side fetch with DELETE method)

## Authentication

- **Web API**: All `/api` resources, except `POST /api/users`, require the header `Authorization: Bearer <apiToken>`. The `apiToken` is returned when a user is created.
- **Web Site**: Uses HTTP Basic Authentication (`createBasicAuthMiddleware()` in `web/auth-middleware.mjs`), which reads `Authorization: Basic <base64(username:password)>` and validates it with `usersServices.authenticateUser()`.
  - `/login` and all `/lists` routes require authentication; `/` is public.
  - Missing or invalid credentials get a `401` response with `WWW-Authenticate: Basic realm="Shopping Lists"`, which makes the browser prompt for them.
  - It is stateless (no cookies or sessions): the browser resends the credentials on every request, and `POST /logout` only works by answering `401`.
  - Passwords are compared in plain text, so this is suitable only for the course exercise (use HTTPS and hashed passwords in a real application).

## Architecture & Dependency Injection

The application is structured into three main layers following separation of concerns, with dependencies explicitly passed through factory functions (Dependency Injection):

- **Data Layer (`data/elastic` & `data/memory`)**: Provides interchangeable data access modules for Elasticsearch (`shopping-lists-data-es.mjs`, `users-data-es.mjs`, using `fetch-elastic.mjs`) and in-memory storage (`shopping-lists-data-mem.mjs`, `users-data-mem.mjs`).
- **Services Layer (`services`)**: Encapsulates business logic, parameter validation, input normalization, and domain error checking (`createShoppingListsServices()`, `createUsersServices()`). Receives the selected data modules as dependencies.
- **Web Layer (`web/api`, `web/site`, `web`)**:
  - **Web API (`web/api`)**: Handles JSON HTTP requests, response formatting, Bearer token authentication (`createBearerAuthMiddleware()`), and 404 route handling (`notFoundHandler`).
  - **Web Site (`web/site`)**: Serves Handlebars templates (`web/site/views`) and static assets (`web/site/public`), using `createBasicAuthMiddleware()`, `notFoundHandler`, and `errorHandlerForSite`.
  - **Error Handling (`web/error-middleware.mjs`, `web/map-to-http-errors.mjs`)**: Centralizes mapping of internal/domain errors, Elasticsearch errors, JSON parsing errors, and 404 routes to HTTP status codes and responses.
- **Server Entry Point (`server.mjs`)**: Composition root that selects the data layer based on `USE_MEMORY_DATA`, instantiates services, API, and site routers, enables CORS on `/api`, mounts Swagger UI at `/api-docs`, and registers the global `errorHandler`.

```mermaid
flowchart TD
    subgraph DataLayer ["Data Layer (data/elastic or data/memory)"]
        SLData["shopping-lists-data-es.mjs / shopping-lists-data-mem.mjs"]
        UData["users-data-es.mjs / users-data-mem.mjs"]
    end

    subgraph ServicesLayer ["Services Layer (services)"]
        SLServices["createShoppingListsServices()"]
        UServices["createUsersServices()"]
    end

    subgraph WebLayer ["Web Layer (web/api, web/site & web)"]
        SLApi["createShoppingListsApi()"]
        UApi["createUsersApi()"]
        SLSite["createShoppingListsSite()"]
    end

    subgraph ServerLayer ["Server Entry Point"]
        Server["server.mjs (Express App + Handlebars + CORS)"]
    end

    SLData -->|"injected into"| SLServices
    UData -->|"injected into"| UServices

    UServices -->|"injected into"| SLSite
    SLServices -->|"injected into"| SLSite
    SLServices -->|"injected into"| SLApi
    UServices -->|"injected into"| SLApi
    UServices -->|"injected into"| UApi

    UApi -->|"mounts /api router on"| Server
    SLApi -->|"mounts /api router on"| Server
    SLSite -->|"mounts / router on"| Server
```

## Testing & Mocking Strategy

Unit tests isolate each layer by mocking the layer directly below it (to simulate dependencies) and simulating the layer above it (to trigger actions):

- **API Layer Tests (`test/shopping-lists-api.test.mjs`)**:
  - **Layer Above (Mocked)**: Fake Express `req` and `res` objects dispatched to the Router via a `run()` helper function.
  - **Unit Under Test**: `createShoppingListsApi()` (Express Router).
  - **Layer Below (Mocked)**: `test/mocks/shopping-lists-services-mock.mjs` and `test/mocks/users-services-mock.mjs` simulate business logic and token verification.
- **Services Layer Tests (`test/shopping-lists-services.test.mjs`)**:
  - **Layer Above (Caller)**: Mocha test suite invoking service methods directly.
  - **Unit Under Test**: `createShoppingListsServices()`.
  - **Layer Below (Mocked)**: `test/mocks/shopping-lists-data-mock.mjs` simulates data persistence and error scenarios.
- **Error Middleware Tests (`test/error-middleware.test.mjs`)**:
  - Tests `notFoundHandler`, `errorHandler`, and `mapToHttpError()` across domain, validation, authentication, JSON `SyntaxError`, and Elasticsearch errors.
- **Manual HTTP Requests (`test/requests/`)**:
  - `.http` files for testing the API with in-memory data (`requests.http`, `requests-users.http`, `requests-errors.http`) and with Elasticsearch (`requests-es.http`, `requests-users-es.http`).

```mermaid
flowchart TD
    subgraph APITesting ["API Layer Unit Testing"]
        direction TD
        MockReqRes["[Layer Above Mock] Fake Express req & res (run helper)"]
        UnitAPI["[Unit Under Test] createShoppingListsApi()"]
        MockServices["[Layer Below Mock] shopping-lists-services-mock & users-services-mock"]

        MockReqRes -->|"dispatches request"| UnitAPI
        UnitAPI -->|"calls service methods"| MockServices
    end

    subgraph ServicesTesting ["Services Layer Unit Testing"]
        direction TD
        MochaSuite["[Layer Above Caller] Mocha Test Suite"]
        UnitService["[Unit Under Test] createShoppingListsServices()"]
        MockData["[Layer Below Mock] shopping-lists-data-mock"]

        MochaSuite -->|"invokes service methods"| UnitService
        UnitService -->|"calls data methods"| MockData
    end
```

## API Documentation

The OpenAPI specification is in `docs/openapi.yaml`. Swagger UI is available at `http://localhost:8000/api-docs`.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS version; supports `--env-file-if-exists`)
- npm
- [Elasticsearch](https://www.elastic.co/elasticsearch) (required when running with the default Elasticsearch data layer; not needed if `USE_MEMORY_DATA=true`)

### Installation

```bash
git clone <repository-url>
cd 2627-leic33D-34D-shopping-lists-app
npm install
```

### Environment Configuration

Both `npm run start` and `npm run dev` load environment variables from `.env` (if present) via Node's `--env-file-if-exists=.env` flag.

Copy `.env.example` to `.env` and adjust the values as needed:

```bash
cp .env.example .env
```

Available variables (see `.env.example`):

- `USE_MEMORY_DATA`: Set to `true` to use the in-memory data layer instead of Elasticsearch (defaults to Elasticsearch when unset or any other value).
- `ELASTICSEARCH_PROTOCOL`: Elasticsearch protocol (default: `http`).
- `ELASTICSEARCH_HOST`: Elasticsearch host (default: `localhost`).
- `ELASTICSEARCH_PORT`: Elasticsearch port (default: `9200`).
- `ELASTICSEARCH_USER`: Elasticsearch username for Basic authentication (default: `elastic`).
- `ELASTICSEARCH_PASSWORD`: Elasticsearch password for Basic authentication.
- `ELASTICSEARCH_URL`: Optional full base URL override (overrides protocol, host, and port when set).

### Running the Application

Start with Elasticsearch (default):

```bash
npm run start
```

Or in watch mode during development:

```bash
npm run dev
```

Or run using the in-memory data layer without Elasticsearch:

```bash
USE_MEMORY_DATA=true npm run start
```

The application will be available at:

- Web Site: `http://localhost:8000`
- REST API: `http://localhost:8000/api`
- Swagger UI: `http://localhost:8000/api-docs`

### Running Tests

```bash
npm test
```

## License

This project is for academic purposes.
