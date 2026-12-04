import ERRORS from '../commons/errors.mjs';

// Authenticates the request using the "Authorization: Bearer <token>" header
function createBearerAuthMiddleware(userServices) {
    if (!userServices) {
        throw new Error('The userServices module is required');
    }

    // Return directly the middleware function
    return bearerToken;
    
    function bearerToken(req, res, next) {
        const authorization = req.get('Authorization');
        const [scheme, token] = authorization?.trim().split(' ') ?? [];

        if (scheme !== 'Bearer' || !token) {
            return next(ERRORS.AUTHENTICATION_REQUIRED('Token is required.'));
        }

        return userServices.getUserByToken(token)
            .then(user => {
                // Make the authenticated user available to the next handlers
                req.user = user;
                next();
            })
            .catch(error => {
                next(error);
            });
    }
}

// Load the default user token for simplicity
// TODO: Implement proper authentication and session management.
//const DEFAULT_USER_TOKEN = '75ea9010-65e4-4fa8-b13c-7c0348b16e12'; // alice in memory
const DEFAULT_USER_TOKEN = 'e12779c1-a8bf-4c73-93be-913b510ac51b'; // alice in elastic

function createSiteAuthMiddleware(userServices) {
    if (!userServices) {
        throw new Error('The userServices module is required');
    }

    return function siteAuthMiddleware(req, res, next) {
        // TODO: implement proper authentication and session management.
        // For this example, we will use a default user token for all requests to the site.
        return userServices.getUserByToken(DEFAULT_USER_TOKEN)
            .then(user => {
                console.log('Authenticated user in site:', user?.id);
                if (!user) {
                    return next(ERRORS.AUTHENTICATION_REQUIRED('Default user not found.'));
                }
                req.user = user;
                next();
            })
    };
}

export default { createBearerAuthMiddleware, createSiteAuthMiddleware };

