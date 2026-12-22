// Makes an administrator and prints a link where they choose their password. The link works for six hours.
//   npm run create-admin -- "Name" name@example.org
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';
import { cleanEmail, hashPassword, resetLink } from '../src/routes/account.js';
import { ROLES, token } from '../src/security.js';

const [name, address] = process.argv.slice(2);
const email = cleanEmail(address);
if (!name || !email) throw new Error('Usage: npm run create-admin -- "Name" name@example.org');
const db = await openDb(config.database);
if (await db.get('SELECT id FROM users WHERE email = ?', email)) throw new Error('This address already has an account. An administrator can change its role on the People page.');
const id = await db.insert('users', { name, email, role_id: ROLES.admin, status: 'active', encrypted_password: await hashPassword(token()) });
console.log(await resetLink({ db, config }, { id }));
await db.close();
