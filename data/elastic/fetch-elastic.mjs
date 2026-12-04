// fetch-elastic.mjs
// Functions for interacting with Elasticsearch using native fetch and Promises (.then / .catch)
import Errors from '../../commons/errors.mjs';

// Configuration from environment variables
const HOSTNAME = process.env.ELASTICSEARCH_HOST || 'localhost';
const PORT = process.env.ELASTICSEARCH_PORT || '9200';
const PROTOCOL = process.env.ELASTICSEARCH_PROTOCOL || 'http';
const USERNAME = process.env.ELASTICSEARCH_USER || 'elastic';
const PASSWORD = process.env.ELASTICSEARCH_PASSWORD || '';
const BASE_URL = process.env.ELASTICSEARCH_URL || `${PROTOCOL}://${HOSTNAME}:${PORT}`;

//console.log(`Elasticsearch configuration: ${BASE_URL}, user: ${USERNAME}, password: ${PASSWORD ? '***' : '(empty)'}`);

export default {
    createDocument, 
    searchDocuments, 
    getDocument, 
    updateDocument, 
    deleteDocument
};

// Generic fetch function for Elasticsearch using Promises (.then / .catch).
// method (string) - HTTP method ('GET', 'POST', 'PUT', 'DELETE')
// path (string) - Request path, e.g. '/lists/_search'
// body (object) - Optional JSON body
// return: a Promise resolving to the Parsed JSON response from Elasticsearch
function fetchElastic(method, path, body = undefined) {

    const url = `${BASE_URL}${path.startsWith('/') ? path : '/' + path}`;

    // Basic authentication header: "Basic " + base64("username:password")
    const authHeader = `Basic ${Buffer.from(`${USERNAME}:${PASSWORD}`).toString('base64')}`;

    const headers = {};
    if (authHeader) {
        headers['Authorization'] = authHeader;
    }

    const options = {
        method,
        headers,
        signal: AbortSignal.timeout(5000) // Set a timeout of 5 seconds for the request
    };

    if (body !== undefined && body !== null) {
        headers['Content-Type'] = 'application/json';
        options.body = typeof body === 'string' ? body : JSON.stringify(body);
    }

    return fetch(url, options)
        .catch(err => {
            console.error(`Error fetching from Elasticsearch: ${err}`);
            return Promise.reject(Errors.ELASTIC_ERROR('Failed to fetch from Elasticsearch'));
        })
        .then(response => {
            console.log(`Elasticsearch request: ${method} ${url} - Status: ${response.status}`);
            if (response.ok) {
                return response.json().catch(err => {
                    return Promise.reject(Errors.ELASTIC_ERROR('Failed to parse JSON response from Elasticsearch'));
                });
            }
            else {
                if (response.status === 404) {
                    return undefined; // Return undefined for 404 Not Found
                }
                return Promise.reject(Errors.ELASTIC_ERROR(`Elasticsearch request failed with status ${response.status}`));
            }
        })
}

// Create a new document in an index (POST /:indexName/_doc).
// Uses ?refresh=wait_for by default to make document searchable without forcing immediate refresh.
// Returns a Promise resolving to the created document's metadata (including _id).
function createDocument(indexName, document, refresh = 'wait_for') {
    const query = refresh ? `?refresh=${refresh}` : '';
    return fetchElastic('POST', `/${indexName}/_doc${query}`, document);
}

// Search/list documents in an index (GET /:indexName/_search or POST /:indexName/_search with query).
function searchDocuments(indexName, query = null) {
    if (query) {
        return fetchElastic('POST', `/${indexName}/_search`, query);
    }
    return fetchElastic('GET', `/${indexName}/_search`);
}

// Get a document by its ID (GET /:indexName/_doc/:id).
function getDocument(indexName, id) {
    return fetchElastic('GET', `/${indexName}/_doc/${id}`);
}

// Update a document by its ID (PUT /:indexName/_doc/:id).
function updateDocument(indexName, id, document, refresh = 'wait_for') {
    const query = refresh ? `?refresh=${refresh}` : '';
    return fetchElastic('PUT', `/${indexName}/_doc/${id}${query}`, document);
}
// Delete a document by its ID (DELETE /:indexName/_doc/:id).
function deleteDocument(indexName, id, refresh = 'wait_for') {
    const query = refresh ? `?refresh=${refresh}` : '';
    return fetchElastic('DELETE', `/${indexName}/_doc/${id}${query}`);
}
