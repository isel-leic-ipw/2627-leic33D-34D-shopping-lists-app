import express from 'express';
import authMiddleware from '../auth-middleware.mjs';
import { errorHandlerForSite, notFoundHandler } from '../error-middleware.mjs';

// Create the web site for shopping lists
export default function createShoppingListsSite(shoppingListsServices, usersServices) {

    if (!shoppingListsServices) {
        throw new Error('The Shopping Lists services module is required in Shopping Lists Site');
    }

    if (!usersServices) {
        throw new Error('The Users services module is required in Shopping Lists Site');
    }

    // Create an Express router for the shopping lists site
    const router = express.Router();

    // Middleware to parse URL-encoded request bodies
    // extended: false means that the querystring library is used to parse the URL-encoded data, 
    // which does not support nested objects. This is sufficient for our use case.
    router.use(express.urlencoded({ extended: false }));

    const {basicAuth, basicAuthAnonymous} = authMiddleware.createBasicAuthMiddleware(usersServices);

    // Get the home page of the shopping lists site (public route; shows the user if credentials are sent)
    router.get('/', basicAuthAnonymous, getHome);

    // Logout route returns 401 and renders the logged-out home page (stateless Basic Auth)
    router.post('/logout', logout);

    // Require HTTP Basic Authentication middleware for /login and all /lists routes
    router.use(basicAuth);

    // Login route triggers Basic Auth challenge and redirects to the user's lists
    router.get('/login', login);

    // Get all lists for a user
    router.get('/lists', getLists);

    // Create a new list
    router.post('/lists', createList);
    
    // Get the form to create a new list
    router.get('/lists/create', getCreateListForm);

    // Get the form to edit a list
    router.get('/lists/:id/edit', getEditListForm);

    // Get a specific list by id
    router.get('/lists/:id', getList);

    // Update a list by id
    // POST method is used because HTML forms do not support PUT method
    // TODO: implement PUT in the client-side using JavaScript fetch API
    router.post('/lists/:id/update', editList);

    // Delete a list by id
    // POST method is used because HTML forms do not support DELETE method
    // TODO: implement DELETE in the client-side using JavaScript fetch API
    router.post('/lists/:id/delete', deleteList);

    // Add an item to a list
    router.post('/lists/:id/items', addItem);

    // Update an item in a list
    // POST method is used because HTML forms do not support PUT method
    // TODO: implement PUT in the client-side using JavaScript fetch API
    router.post('/lists/:id/items/:itemId/patch', updateItem);

    // Delete an item from a list
    // POST method is used because HTML forms do not support DELETE method
    // TODO: implement DELETE in the client-side using JavaScript fetch API
    router.post('/lists/:id/items/:itemId/delete', deleteItem);

    // Handle non-existent routes (404 Not Found)
    router.use(notFoundHandler);

    // Error handling middleware for the site
    router.use(errorHandlerForSite);

    return router;

    // Render the home page using Handlebars template
    function getHome(req, res) {
        res.render('home', { title: 'Shopping Lists Home', user: req.user });
    }

    // Redirect authenticated users to their shopping lists
    function login(req, res) {
        res.redirect('/lists');
    }

    // Invalidate Basic Auth credentials in the browser and render logged-out home view
    function logout(req, res) {
        res.set('WWW-Authenticate', 'Basic realm="Shopping Lists"');
        res.status(401).render('home', { title: 'Shopping Lists Home', user: null });
    }

    // Get all lists for a user
    function getLists(req, res, next) {
        return shoppingListsServices.getLists(req.user.id)
            .then(lists => res.render('lists', { lists, user: req.user }))
            .catch(next);
    }

    // Get a specific list by id for a user and render the list-detail page
    function getList(req, res, next) {
        return shoppingListsServices.getList(req.user.id, req.params.id)
            .then(list => res.render('list-detail', { list, user: req.user }))
            .catch(next);
    }

    // Render the form to edit a list with no list data (for creating a new list)
    function getCreateListForm(req, res) {
        res.render('edit-list', { user: req.user, list: null });
    }

    // Handle the form to edit a list with the list data
    function getEditListForm(req, res, next) {
        return shoppingListsServices.getList(req.user.id, req.params.id)
            .then(list => res.render('edit-list', { user: req.user, list }))
            .catch(next);
    }

    // Handle the creation of a new list for a user
    function createList(req, res, next) {
        return shoppingListsServices.createNewList(req.user.id, req.body?.name)
            .then(() => res.redirect('/lists'))
            .catch(next);
    }

    // Handle the update of a list of a user by id
    function editList(req, res, next) {
        return shoppingListsServices.updateList(
                req.user.id, 
                req.params.id, 
                req.body?.name
            ).then(() => res.redirect(303, `/lists/${req.params.id}`))
            .catch(next);
    }

    // Handle the deletion of a list of a user by id
    function deleteList(req, res, next) {
        return shoppingListsServices.removeList(req.user.id, req.params.id)
            .then(() => res.redirect('/lists'))
            .catch(next);
    }

    // Handle the addition of an item to a list of a user by list id
    function addItem(req, res, next) {
        return shoppingListsServices.addItemToList(
                req.user.id, 
                req.params.id, 
                req.body,
            ).then(() => res.redirect(`/lists/${req.params.id}`))
            .catch(next);
    }

    // Handle the update of an item in a list of a user by list id and item id
    function updateItem(req, res, next) {
        return shoppingListsServices.updateItemFromList(
                req.user.id, 
                req.params.id, 
                req.params.itemId,
                req.body
            ).then(() => res.redirect(`/lists/${req.params.id}`))
            .catch(next);
    }

    // Handle the deletion of an item from a list of a user by list id and item id
    function deleteItem(req, res, next) {
        return shoppingListsServices.removeItemFromList(
                req.user.id, 
                req.params.id, 
                req.params.itemId
            ).then(() => res.redirect(`/lists/${req.params.id}`))
            .catch(next);
    }

}
