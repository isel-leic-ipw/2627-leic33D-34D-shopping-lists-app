import Errors, { ERROR_CODES } from '../commons/errors.mjs';


export default { createBearerAuthMiddleware, createBasicAuthMiddleware };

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
            return next(Errors.AUTHENTICATION_REQUIRED('Token is required.'));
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

// Authenticates the request using the "Authorization: Basic <base64(username:password)>" header
function createBasicAuthMiddleware(userServices) {
    if (!userServices) {
        throw new Error('The userServices module is required');
    }

    return basicAuth;

    // A basic auth challenge is used to prompt the client to provide credentials. 
    // The WWW-Authenticate header is set to indicate that Basic authentication is required.
    function sendBasicAuthChallenge(res, next, message) {
        res.set('WWW-Authenticate', 'Basic realm="Shopping Lists"');
        return next(Errors.AUTHENTICATION_REQUIRED(message));
    }

    function basicAuth(req, res, next) {
        const authorization = req.get('Authorization');
        const [scheme, credentials] = authorization?.trim().split(' ') ?? [];

        if (scheme?.toLowerCase() !== 'basic' || !credentials) {
            return sendBasicAuthChallenge(res, next, 'Basic authentication credentials are required.');
        }

        const decoded = Buffer.from(credentials, 'base64').toString('utf-8');
        const [username, password] = decoded.split(':');

        if (!username || !password) {
            return sendBasicAuthChallenge(res, next, 'Invalid Basic authentication credentials format.');
        }

        return userServices.authenticateUser(username, password)
            .then(user => {
                // Make the authenticated user available to the next handlers
                req.user = user;
                next();
            })
            .catch(error => {
                // If the error is an authentication required error, send a Basic auth challenge
                if (error?.code === ERROR_CODES.AUTHENTICATION_REQUIRED_CODE) {
                    return sendBasicAuthChallenge(res, next, error.description);
                }
                next(error);
            });
    }
}

