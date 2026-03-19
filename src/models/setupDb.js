const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'subscription_api',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
});

const setupDatabase = async () => {
  const client = await pool.connect();
  try {
    console.log('Setting up database...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (role IN ('free', 'premium')),
        subscription_expires_at TIMESTAMP,
        failed_login_attempts INTEGER DEFAULT 0,
        locked_until TIMESTAMP,
        last_login TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Add security columns to existing table if upgrading from old version
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS content (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(255) NOT NULL,
        body TEXT NOT NULL,
        is_premium BOOLEAN DEFAULT false,
        category VARCHAR(100),
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS access_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        content_id UUID REFERENCES content(id) ON DELETE SET NULL,
        endpoint VARCHAR(255),
        method VARCHAR(10),
        status_code INTEGER,
        ip_address VARCHAR(45),
        user_agent TEXT,
        accessed_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS subscription_history (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        plan VARCHAR(20) NOT NULL,
        amount DECIMAL(10,2),
        payment_method VARCHAR(50),
        transaction_id VARCHAR(255),
        started_at TIMESTAMP DEFAULT NOW(),
        expires_at TIMESTAMP NOT NULL
      );
    `);

    await client.query(`
      INSERT INTO content (title, body, is_premium, category) VALUES
        ('Welcome to Our Platform', 'This is free content available to all users.', false, 'general'),
        ('Getting Started Guide', 'A beginner-friendly guide to using our platform.', false, 'tutorial'),
        ('Premium Article: Advanced Techniques', 'Exclusive advanced content for premium subscribers.', true, 'advanced'),
        ('Premium Tutorial: Deep Dive', 'An exclusive deep-dive tutorial for premium members.', true, 'tutorial'),
        ('Community Highlights', 'Monthly highlights from our free community.', false, 'community'),
        ('Premium Research Report', 'Exclusive research data for premium subscribers.', true, 'research')
      ON CONFLICT DO NOTHING;
    `);

    console.log('✅ Database setup complete!');
    console.log('✅ Sample content seeded!');
  } catch (err) {
    console.error('❌ Database setup failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
};

setupDatabase().catch(console.error);
