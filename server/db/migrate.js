import 'dotenv/config';
import pool from '../src/config/db.js';

async function migrate() {
  const [[{ databaseName }]] = await pool.query('SELECT DATABASE() AS databaseName');
  if (!databaseName) {
    throw new Error('DB_NAME must be configured before running the database migration');
  }

  const [[{ productsTable }]] = await pool.query(
    `SELECT COUNT(*) AS productsTable
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products'`
  );
  if (!productsTable) {
    throw new Error('The products table does not exist. Run npm run db:setup for a new database first.');
  }

  await pool.query(`CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  await pool.query(
    `INSERT IGNORE INTO categories (name, slug) VALUES
      ('Electronics', 'electronics'),
      ('Workspace', 'workspace'),
      ('Bags & Travel', 'bags'),
      ('Lifestyle', 'lifestyle')`
  );

  const [[{ categoryColumn }]] = await pool.query(
    `SELECT COUNT(*) AS categoryColumn
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND COLUMN_NAME = 'category_id'`
  );
  const shouldBackfillCategories = !categoryColumn;
  if (!categoryColumn) {
    await pool.query('ALTER TABLE products ADD COLUMN category_id INT NULL');
  }

  const [[{ categoryIndex }]] = await pool.query(
    `SELECT COUNT(*) AS categoryIndex
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND INDEX_NAME = 'idx_products_category'`
  );
  if (!categoryIndex) {
    await pool.query('CREATE INDEX idx_products_category ON products (category_id)');
  }

  const [[{ categoryForeignKey }]] = await pool.query(
    `SELECT COUNT(*) AS categoryForeignKey
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND COLUMN_NAME = 'category_id'
       AND REFERENCED_TABLE_NAME = 'categories'`
  );
  if (!categoryForeignKey) {
    await pool.query(
      'ALTER TABLE products ADD CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL'
    );
  }

  await pool.query(`CREATE TABLE IF NOT EXISTS addresses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    street VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL DEFAULT '',
    postal_code VARCHAR(20) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_addresses_user_default (user_id, is_default)
  )`);

  await pool.query(`CREATE TABLE IF NOT EXISTS cart_items (
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`);

  if (shouldBackfillCategories) {
    await pool.query(`UPDATE products p
      JOIN categories c ON c.slug = CASE
        WHEN LOWER(CONCAT(p.name, ' ', COALESCE(p.description, ''))) REGEXP 'headphone|watch|keyboard|wireless|smart|led' THEN 'electronics'
        WHEN LOWER(CONCAT(p.name, ' ', COALESCE(p.description, ''))) REGEXP 'lamp|notebook|desk|mug' THEN 'workspace'
        WHEN LOWER(CONCAT(p.name, ' ', COALESCE(p.description, ''))) REGEXP 'tote|backpack|bag' THEN 'bags'
        WHEN LOWER(CONCAT(p.name, ' ', COALESCE(p.description, ''))) REGEXP 'bottle|sneaker|shoe' THEN 'lifestyle'
        ELSE NULL
      END
      SET p.category_id = c.id
      WHERE p.category_id IS NULL`);
  }
}

try {
  await migrate();
  console.log('Database migration completed. Existing records were preserved.');
} finally {
  await pool.end();
}
