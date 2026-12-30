# Jay Shankar Bag Printing

Static website for non-woven bag printing: Home, Products, Printing, About, Contact.

## Add your details
Open `script.js` and fill in `whatsapp`, `phone`, `address` and `hours`.

## Put it online (GitHub Pages)
Repository Settings > Pages > Source: "Deploy from a branch" > `main`, folder `/ (root)` > Save.


## Online order management setup

The customer checkout now creates an order number and can save orders to Supabase before opening WhatsApp. The admin dashboard is at `admin.html`.

To activate shared online order storage:

1. Create a Supabase project.
2. Run `supabase-schema.sql` in the Supabase SQL Editor.
3. Copy the Project URL and anon/public key into `backend-config.js`. Never add a service_role key to this public repository.
4. In Supabase Authentication, create an admin user. Then run the one-time profile insert statement at the bottom of `supabase-schema.sql`, replacing the email with that admin email.
5. Open `admin.html` and sign in.

Until Supabase is configured, checkout falls back to WhatsApp and saves a local copy only in the customer's browser. Those local orders are not shared with the admin dashboard. Online payments are not enabled.
