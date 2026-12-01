// Creates the tables, an admin account and a few sample products.
// Usage: npm run db:setup
import 'dotenv/config';
import fs from 'fs';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  allowPublicKeyRetrieval: true, // needed for MySQL 8 on localhost
  multipleStatements: true,
});

const schema = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
await connection.query(schema);
await connection.query(`USE ${process.env.DB_NAME}`);

const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
await connection.query(
  'INSERT IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
  ['Admin', process.env.ADMIN_EMAIL, passwordHash, 'admin']
);

const products = [
  ['Ceramic Mug', 'Hand-glazed 350ml speckled ceramic coffee mug.', 349, 40, '/uploads/ceramic-mug.jpg'],
  ['Canvas Tote', 'Heavy cotton everyday tote bag with reinforced straps.', 599, 25, '/uploads/canvas-tote.jpg'],
  ['Desk Lamp', 'Warm LED adjustable-arm desk lamp with dimmer.', 1299, 12, '/uploads/desk-lamp.jpg'],
  ['Notebook Set', 'Three dotted A5 hardcover notebooks in charcoal, navy, and sage.', 299, 60, '/uploads/notebook-set.jpg'],
  ['Wireless ANC Headphones', 'Over-ear Bluetooth noise cancelling headphones with 30-hour battery.', 2499, 18, '/uploads/wireless-headphones.jpg'],
  ['Smart Fitness Watch', 'AMOLED fitness smartwatch with heart-rate and activity tracking.', 3299, 15, '/uploads/smart-watch.jpg'],
  ['Mechanical Keyboard', 'Compact 75% wireless mechanical keyboard with tactile switches.', 2799, 9, '/uploads/mechanical-keyboard.jpg'],
  ['Insulated Steel Bottle', '750ml double-wall vacuum insulated stainless steel flask.', 699, 34, '/uploads/steel-bottle.jpg'],
  ['Everyday Laptop Backpack', 'Water-resistant 15.6-inch commuter backpack with padded sleeve.', 1499, 20, '/uploads/laptop-backpack.jpg'],
  ['Athletic Running Sneakers', 'Lightweight breathable mesh running shoes with cushioned sole.', 1899, 14, 'https://upload.wikimedia.org/wikipedia/commons/8/87/Sneaker.jpg'],
];
const categoryByProduct = {
  'Ceramic Mug': 'workspace',
  'Canvas Tote': 'bags',
  'Desk Lamp': 'workspace',
  'Notebook Set': 'workspace',
  'Wireless ANC Headphones': 'electronics',
  'Smart Fitness Watch': 'electronics',
  'Mechanical Keyboard': 'electronics',
  'Insulated Steel Bottle': 'lifestyle',
  'Everyday Laptop Backpack': 'bags',
  'Athletic Running Sneakers': 'lifestyle',
};
for (const product of products) {
  const [[existing]] = await connection.query('SELECT id FROM products WHERE name = ? LIMIT 1', [product[0]]);
  if (!existing) {
    const [[category]] = await connection.query(
      'SELECT id FROM categories WHERE slug = ?',
      [categoryByProduct[product[0]]]
    );
    await connection.query(
      'INSERT INTO products (name, description, price, stock, image_url, category_id) VALUES (?, ?, ?, ?, ?, ?)',
      [...product, category.id]
    );
  }
}

console.log(`Database ready. Admin login: ${process.env.ADMIN_EMAIL} / ${process.env.ADMIN_PASSWORD}`);
await connection.end();
