import express from 'express';
import swaggerUi from 'swagger-ui-express';
import yaml from 'yamljs';
import path from 'path';
import url from 'url';
import hbs from 'hbs';
import createShoppingListsApi from './web/api/shopping-lists-api.mjs';
import createUsersApi from './web/api/users-api.mjs';
import createShoppingListsSite from './web/site/shopping-lists-site.mjs';
import createShoppingListsServices from './services/shopping-lists-services.mjs';
import createUsersServices from './services/users-services.mjs';
import shoppingListsMemData from './data/memory/shopping-lists-data-mem.mjs';
import shoppingListsEsData from './data/elastic/shopping-lists-data-es.mjs';
import userMemData from './data/memory/users-data-mem.mjs';
import usersEsData from './data/elastic/users-data-es.mjs';
import { errorHandler } from './web/error-middleware.mjs';
import cors from 'cors';

const CURRENT_DIR = url.fileURLToPath(new URL('.', import.meta.url));
const PATH_VIEWS = path.join(CURRENT_DIR, 'web', 'site', 'views');
const PATH_PUBLIC = path.join(CURRENT_DIR, 'web', 'site', 'public');
const PATH_PARTIALS = path.join(PATH_VIEWS, 'partials');


// Create the services and APIs for shopping lists and users
let usersServices;
let shoppingListsServices;
let shoppingListsApi;
let usersApi;
let shoppingListsSite;

// Use in-memory data if the USE_MEMORY_DATA environment variable is set to true
// Elasticsearch data is used by default and requires an Elasticsearch server running at http://localhost:9200
let shoppingListsData = shoppingListsEsData;
let usersData = usersEsData;

if (process.env.USE_MEMORY_DATA === 'true') {
  console.log('Using in-memory data module for shopping lists and users');
  shoppingListsData = shoppingListsMemData;
  usersData = userMemData;
} else {
  console.log('Using Elasticsearch data module for shopping lists and users');
}

try {
  usersServices = createUsersServices(usersData);
  shoppingListsServices = createShoppingListsServices(shoppingListsData);
  shoppingListsApi = createShoppingListsApi(shoppingListsServices, usersServices);
  usersApi = createUsersApi(usersServices);
  shoppingListsSite = createShoppingListsSite(shoppingListsServices, usersServices);
} catch (error) {
  console.error('Error creating services or APIs:', error);
  process.exit(1);
}

// WARNING:
// This is a version of Shopping Lists Web Application with a web site and a 
// REST API, but with the following limitations:
// - Web site uses stateless HTTP Basic authentication (no sessions, no user management UI);
// - No integration tests;
// - No end-to-end tests (only manual tests with browser and Rest Client).

const PORT = 8000;  // Port number for the tests

// Load the OpenAPI specification from the YAML file
const swaggerDocs = yaml.load('./docs/openapi.yaml');

// Create an Express application
const app = express(); // Express function returns an app

// Serve the OpenAPI specification and Swagger UI for API documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// Configure Handlebars view engine
app.set('view engine', 'hbs');
app.set('views', PATH_VIEWS);
app.use(express.static(PATH_PUBLIC));
hbs.registerPartials(PATH_PARTIALS, {
  rename: (name) => name // Prevents replacing hyphens with underscores
});

// Enable CORS for all API routes to allow cross-origin requests from any origin for a public API
app.use('/api', cors());

app.use('/api', usersApi);
app.use('/api', shoppingListsApi);

// Serve the web site
app.use('/', shoppingListsSite);

// Centralized error handling middleware
app.use(errorHandler);

// App listening...
app.listen(PORT, () => {
  console.log(`Shopping Lists app listening at http://localhost:${PORT}`);
  console.log(`Swagger UI available at http://localhost:${PORT}/api-docs`);
});
