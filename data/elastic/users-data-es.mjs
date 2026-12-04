import crypto from 'crypto';
import fetchES from './fetch-elastic.mjs';
import Errors from '../../commons/errors.mjs';

const USERS_INDEX = 'users-shopping-lists';

export default {
  getUserByToken,
  getUserByUsername,
  createUser
};

// All functions return a Promise.

// Get a user by api token. Resolves with undefined if there is no such user.
function getUserByToken(token){

  if (!token) {
    return Promise.reject(Errors.INVALID_API_TOKEN());
  }

  // Create a query to search for a user by apiToken in the Elasticsearch index
  // Use a term query on the 'apiToken.keyword' field to match the exact token
  const matchToken = { query: { term: { 'apiToken.keyword': token } } };

  return fetchES.searchDocuments(USERS_INDEX, matchToken)
  .then(result => {
    if (!result) {
      return undefined;
    }
    const user = result.hits?.hits[0]?._source;
    const userId = result.hits?.hits[0]?._id;
    if (!user || !userId) {
      return undefined;
    }
    // Return the user object with the id property
    return Object.assign({ id: userId }, user);
  })
}

// Get a user by username. Resolves with undefined if there is no such user.
function getUserByUsername(username){

  if (!username) {
    return Promise.reject(Errors.INVALID_PARAMETER('username', 'Username is required.'));
  }

  // Create a query to search for a user by username in the Elasticsearch index
  // Use a term query on the 'username.keyword' field to match the exact username
  const matchUsername = { query: { term: { 'username.keyword': username } } };

  return fetchES.searchDocuments(USERS_INDEX, matchUsername)
  .then(result => {
    if (!result) {
      return undefined;
    }
    const user = result.hits?.hits[0]?._source;
    const userId = result.hits?.hits[0]?._id;
    if (!user || !userId) {
      return undefined;
    }
    // Return the user object with the id property
    return Object.assign({ id: userId }, user);
  })
}

// Create a new user
function createUser(username, password){

  // Create a new user object with a unique ID and an API token
  const apiToken = crypto.randomUUID(); // Generate a unique API token for the new user
  const newUser = { username, password, apiToken };

  // Create the new user in Elasticsearch
  return fetchES.createDocument(USERS_INDEX, newUser)
    .then(result => {
      if (result && result._id) {
        console.log(`Result of createUser: ${Object.assign({ id: result._id }, newUser)}`);
        // Return the new user object with the id property
        return Object.assign({ id: result._id }, newUser);
      }
      else {
        return Promise.reject(Errors.ELASTIC_ERROR('Failed to create new user in Elasticsearch'));
      }
    });
}
