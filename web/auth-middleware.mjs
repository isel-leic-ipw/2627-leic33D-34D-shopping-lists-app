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

// Authenticates the request using the "Authorization: Basic <base64(username:password)>" header.
function createBasicAuthMiddleware(userServices) {
    if (!userServices) {
        throw new Error('The userServices module is required');
    }

    return {basicAuth, basicAuthAnonymous};

    // A basic auth challenge is used to prompt the client to provide credentials. 
    // The WWW-Authenticate header is set to indicate that Basic authentication is required.
    function sendBasicAuthChallenge(res, next, message) {
        // Send a Basic auth challenge to the client
        res.set('WWW-Authenticate', 'Basic realm="Shopping Lists"');
        return next(Errors.AUTHENTICATION_REQUIRED(message));
    }

    // Verifies the "Authorization: Basic <base64(username:password)>" header and resolves with the user.
    function verifyBasicCredentials(authorization) {
        const [scheme, credentials] = authorization?.trim().split(' ') ?? [];

        if (scheme?.toLowerCase() !== 'basic' || !credentials) {
            return Promise.reject(Errors.AUTHENTICATION_REQUIRED('Basic authentication credentials are required.'));
        }

        const decoded = Buffer.from(credentials, 'base64').toString('utf-8');
        const i = decoded.indexOf(':');
        const username = i === -1 ? decoded : decoded.slice(0, i);
        const password = i === -1 ? undefined : decoded.slice(i + 1);
        
        if (!username || !password) {
            return Promise.reject(Errors.AUTHENTICATION_REQUIRED('Invalid Basic authentication credentials format.'));
        }

        return userServices.authenticateUser(username, password);
    }

    // This middleware requires HTTP Basic Authentication. 
    // If the Authorization header is missing or invalid, it sends a Basic auth challenge.
    function basicAuth(req, res, next) {
        return verifyBasicCredentials(req.get('Authorization'))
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

    // This middleware allows anonymous access if no valid Authorization header is present.
    // Necessary for the home page, which is public but shows the user if valid credentials are sent.
    function basicAuthAnonymous(req, res, next) {
        const authorization = req.get('Authorization');
        if (!authorization) {
            return next();
        }

        return verifyBasicCredentials(authorization)
            .then(user => {
                req.user = user;
                next();
            })
            .catch(error => {
                if (error?.code === ERROR_CODES.AUTHENTICATION_REQUIRED_CODE) {
                    return next();
                }
                next(error);
            });
    }
}

