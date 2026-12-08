import { waitUntil } from '@vercel/functions';
import { createApp } from '../server/app.js';
import { createVercelHandler } from '../server/vercel-runtime.js';

// NODEJS_HELPERS=0 in vercel.json leaves request parsing to Express/multer.
export default createVercelHandler({
  initialize: (configuration) => createApp(configuration, { disableAutoMail: true }),
  waitUntil,
});
