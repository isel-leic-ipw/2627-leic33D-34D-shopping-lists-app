import Errors from '../../commons/errors.mjs';
import fetchES from './fetch-elastic.mjs';

const LISTS_INDEX = 'shopping-lists';

// --------- Shopping lists data in Elasticsearch ---------

// Export the functions for managing shopping lists and items in memory
export default {
    getLists,
    getList,
    createNewList,
    updateList,
    removeList,
    addItemToList,
    updateItemFromList,
    removeItemFromList
};

// Get all lists
function getLists(userId){

  // Create a query to search for lists by userId in the Elasticsearch index
  // Use a term query on the 'userId.keyword' field to match the exact userId and limit the size to 1000 results
  // TODO: Implement pagination for large number of lists in the future
  const queryUserId = { size: 1000, query: { term: { 'userId.keyword': userId } } };

  // Return the USER_LISTS array from the user id
  return fetchES.searchDocuments(LISTS_INDEX, queryUserId).then(result => {
    if (!result) {
      return [];
    }
    const lists = result.hits?.hits;
 
    if (!lists || lists.length === 0) {
      return [];
    }
    // Return an array of list objects from the search result
    return lists.map(hit => Object.assign({ id: hit._id }, hit._source));
  });
}

// Get a list by id
// Returns a Promise that resolves with the list object if found, or rejects with an InternalError if not found.
// The list object has the following structure: { id, userId, name, items: [...], countItems }
function getList(userId, id){

  // Get the list from the USER_LISTS array by id
  return fetchES.getDocument(LISTS_INDEX, id)
    .then(list => {
      if (!list || list._source.userId !== userId){
        return Promise.reject(Errors.LIST_NOT_FOUND(id));
      }
      // Remove the userId from the list object before returning it
      return Object.assign({ id: list._id }, list._source);
    });
}

// Create a new list
// Returns a Promise that resolves with the newly created list object.
// The object has the following structure: { id, userId, name, items: [], countItems }
function createNewList(userId, listName){

  const newList = { userId, name: listName, items: [], countItems: 0 };
  // Add the new list to the Elasticsearch index
  return fetchES.createDocument(LISTS_INDEX, newList).then(list => {
    if (!list || !list._id) {
      return Promise.reject(Errors.ELASTIC_ERROR('Failed to create new list'));
    }
    return Object.assign({ id: list._id }, newList);
  });
}

// Update a list with a name
// Returns a Promise that resolves with the updated list object.
// The object has the following structure: { id, userId, name, items: [...], countItems }
function updateList(userId, id, name){

  // Get the list from Elasticsearch by id
  return fetchES.getDocument(LISTS_INDEX, id)
    .then(list => {
      if (!list || list._source.userId !== userId){
        return Promise.reject(Errors.LIST_NOT_FOUND(id));
      }
      const updatedList = Object.assign({}, list._source, { name });
      // Update the list name in Elasticsearch
      return fetchES.updateDocument(LISTS_INDEX, id, updatedList).then(() => {
        // Return the updated list
        return Object.assign({ id }, updatedList);
      });
    });
}

// Remove a list by id
// Returns a Promise that resolves with the removed list object.
// The object has the following structure: { id, userId, name, items: [...], countItems }
function removeList(userId, id){

  // Get the list from Elasticsearch by id
  return fetchES.getDocument(LISTS_INDEX, id)
    .then(list => {
      if (!list || list._source.userId !== userId){
        return Promise.reject(Errors.LIST_NOT_FOUND(id));
      }
      // Remove the list from Elasticsearch
      return fetchES.deleteDocument(LISTS_INDEX, id).then(() => {
        // Return the removed list
        return Object.assign({ id }, list._source);
      });
    });
}

// ---- Items in a list ----

// Add item to a specific list
// Returns a Promise that resolves with the newly added item object.
// The object has the following structure: { id, name, quantity, bought }
function addItemToList(userId, idList, newItem){

  return getList(userId, idList).then(list => {

    list.countItems++;
    const item = {
      id: list.countItems, 
      name: newItem.name.trim(), 
      quantity: newItem.quantity ?? 1, 
      bought: newItem.bought ?? false
    };

    // Remove the id before updating the list in Elasticsearch
    delete list.id;

    // Add the new item to the list's items array
    list.items.push(item);

    // Update the list in Elasticsearch with the new item (without the id property)
    return fetchES.updateDocument(LISTS_INDEX, idList, list).then(() => {
      // Return the newly added item
      return item;
    });

  });
}

// Partially update an item of a list
// Returns a Promise that resolves with the updated item object.
// The object has the following structure: { id, name, quantity, bought }
function updateItemFromList(userId, listId, itemId, partialItem){
  
  return getList(userId, listId).then(list => {
    
    // Find the index of the item with the specified itemId in the list's items array
    const itemIndex = list.items.findIndex(item => item.id == itemId);
    if (itemIndex == -1){
      return Promise.reject(Errors.ITEM_NOT_FOUND(itemId));
    }

    // Create a new object with the properties to update, using the existing values if not provided
    const partialItemToUpdate = {
      name: partialItem.name?.trim() ?? list.items[itemIndex].name,
      quantity: partialItem.quantity ?? list.items[itemIndex].quantity,
      bought: partialItem.bought ?? list.items[itemIndex].bought
    };

    // Remove the id before updating the list in Elasticsearch
    delete list.id;

    // Update the item with the partialItem properties
    list.items[itemIndex] = Object.assign(list.items[itemIndex], partialItemToUpdate);
    
    // Update the list in Elasticsearch with the updated item (without the id property)
    return fetchES.updateDocument(LISTS_INDEX, listId, list).then(() => {
      // Return the updated item
      return list.items[itemIndex];
    });
  });
}

// Remove an item from a list
// Returns a Promise that resolves with the removed item object.
// The object has the following structure: { id, name, quantity, bought }
function removeItemFromList(userId, listId, itemId){

  return getList(userId, listId).then(list => {

    // Find the index of the item with the specified itemId in the list's items array
    const itemIndex = list.items.findIndex(item => item.id == itemId);
    if (itemIndex == -1){
      return Promise.reject(Errors.ITEM_NOT_FOUND(itemId));
    }

    const item = list.items[itemIndex];
    list.items.splice(itemIndex, 1); // Remove the item from the list

    // Remove the id before updating the list in Elasticsearch
    delete list.id;

    // Remove the item from the list updating the list in Elasticsearch (without the id property)
    return fetchES.updateDocument(LISTS_INDEX, listId, list).then(() => {
      // Return the removed item
      return item;
    });
  });
}
