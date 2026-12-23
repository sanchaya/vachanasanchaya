// Prints the private address where a scholar answers the questions about names. Needs the SECRET_KEY and SITE_URL of the running site.
//   npm run review-link
import { config } from '../src/config.js';
import { reviewKey } from '../src/routes/name-review.js';

if (!process.env.SECRET_KEY) throw new Error('Set SECRET_KEY to the key the site runs with. Without one the address changes at every start.');
console.log(`${config.siteUrl}/name-review/${reviewKey(config.secret)}`);
