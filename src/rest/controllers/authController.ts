// @ts-ignore
import jwt from 'jsonwebtoken';
import type {Express, Request, Response} from 'express';
import {createError} from '../errors';
import type {NextFunction} from 'express';
import {mainUrl} from '../server';

/**
 * This class handles the API login and request authentication.
 *
 * There is a login function which, if successful, returns an access token.
 * The requestHandler is a middleware used on all request secured with basic auth.
 * And verifies against the access token.
 *
 * Sub-Routes can be assigned in the constructor.
 */
export class AuthController {
    public router: Express;

    private readonly jwtSecretPhrase: string;
    private readonly restPassword: string;

    constructor(router: Express, secret: string, restPassword: string) {
        this.router = router;
        this.jwtSecretPhrase = secret;
        this.restPassword = restPassword;
        this.requestHandler = this.requestHandler.bind(this);
        this.login = this.login.bind(this);

        this.router.post(mainUrl + '/auth/login', this.login);
        this.router.use(mainUrl, this.requestHandler);
    }

    // login returns an access token which is then used for further requests.
    login(req: Request, res: Response) {
        console.log('auth login', req.url);
        if (req.body.password !== this.restPassword) {
            return res.status(401).json({error: createError('AC-L1')});
        }
        const signedAccessToken = jwt.sign(
            {email: req.body.email, passphrase: req.body.password},
            this.jwtSecretPhrase,
            {expiresIn: '30m'}
        );

        return res.json({
            accessToken: signedAccessToken
        });
    }

    // This handler is used as middleware and will be called on all API endpoints configured
    // with "securedBy: basic_auth"
    requestHandler(req: Request, res: Response, next: NextFunction) {
        console.log('auth requestHandler', req.url);
        if (req.headers.authorization == null) {
            return res.status(401).json({error: createError('AC-V1')});
        }

        const decodedToken = jwt.decode(req.headers.authorization);
        if (decodedToken === null || decodedToken.exp === undefined) {
            return res.status(401).json({error: createError('AC-V2')});
        }

        return jwt.verify(req.headers.authorization, this.jwtSecretPhrase, (err: Error) => {
            if (err) {
                return res.status(401).json({error: createError('AC-V3')});
            }
            return next();
        });
    }
}
