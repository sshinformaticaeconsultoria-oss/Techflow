import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session";

declare module "express-session" {
  interface SessionData {
    userId: number;
    userName: string;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DATABASE_PATH || "techflow.db";
const db = new Database(dbPath);

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    sector TEXT
  );

  CREATE TABLE IF NOT EXISTS service_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    priority TEXT DEFAULT 'medium',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_order_id INTEGER,
    technician_name TEXT NOT NULL,
    scheduled_at DATETIME NOT NULL,
    FOREIGN KEY (service_order_id) REFERENCES service_orders(id)
  );

  CREATE TABLE IF NOT EXISTS technicians (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    sector TEXT NOT NULL,
    specialty TEXT NOT NULL,
    hire_date DATE NOT NULL,
    satisfaction_score REAL DEFAULT 5.0
  );

  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_name TEXT NOT NULL,
    sector TEXT NOT NULL,
    representative_name TEXT NOT NULL,
    email TEXT NOT NULL,
    priority TEXT DEFAULT 'medium',
    max_response_time INTEGER NOT NULL, -- in hours
    contract_start_date DATE NOT NULL,
    satisfaction_score REAL DEFAULT 5.0
  );

  CREATE TABLE IF NOT EXISTS chat_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'public' or 'private'
    is_group BOOLEAN DEFAULT 0,
    creator_id INTEGER NOT NULL,
    access_code TEXT,
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(creator_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(room_id) REFERENCES chat_rooms(id),
    FOREIGN KEY(sender_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS access_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    login_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    logout_at DATETIME,
    status TEXT DEFAULT 'online', -- 'online', 'offline', 'busy', 'meeting'
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'offline';
  ALTER TABLE users ADD COLUMN last_seen DATETIME;
`);

// Insert default user if not exists
const userExists = db.prepare("SELECT * FROM users WHERE username = ?").get("admin");
if (!userExists) {
  db.prepare("INSERT INTO users (username, password, name) VALUES (?, ?, ?)").run("admin", "admin123", "Administrador");
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());
  
  // Session configuration for iframe compatibility
  app.use(session({
    secret: process.env.SESSION_SECRET || 'techflow-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true,      // Required for SameSite=None
      sameSite: 'none',  // Required for cross-origin iframe
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  // Auth Middleware
  const requireAuth = (req: any, res: any, next: any) => {
    if (req.session.userId) {
      next();
    } else {
      res.status(401).json({ error: "Unauthorized" });
    }
  };

  // Auth Routes
  app.post("/api/register", (req, res) => {
    const { username, password, name, email, sector } = req.body;
    try {
      const info = db.prepare(
        "INSERT INTO users (username, password, name, email, sector) VALUES (?, ?, ?, ?, ?)"
      ).run(username, password, name, email, sector);
      res.json({ id: info.lastInsertRowid });
    } catch (error: any) {
      if (error.message.includes("UNIQUE constraint failed")) {
        res.status(400).json({ error: "Nome de usuário já existe" });
      } else {
        res.status(500).json({ error: "Erro ao registrar usuário" });
      }
    }
  });

  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password);
    
    if (user) {
      req.session.userId = user.id;
      req.session.userName = user.name;

      // Log access
      db.prepare("UPDATE users SET status = 'online', last_seen = CURRENT_TIMESTAMP WHERE id = ?").run(user.id);
      db.prepare("INSERT INTO access_logs (user_id, status) VALUES (?, 'online')").run(user.id);

      res.json({ id: user.id, name: user.name, username: user.username, email: user.email, sector: user.sector });
    } else {
      res.status(401).json({ error: "Usuário ou senha inválidos" });
    }
  });

  app.get("/api/me", (req: any, res) => {
    if (req.session.userId) {
      const user: any = db.prepare("SELECT id, name, username, email, sector FROM users WHERE id = ?").get(req.session.userId);
      res.json(user);
    } else {
      res.status(401).json({ error: "Not logged in" });
    }
  });

  app.patch("/api/users/me", requireAuth, (req: any, res) => {
    const { name, email, sector, password } = req.body;
    const userId = req.session.userId;

    try {
      if (password) {
        db.prepare("UPDATE users SET name = ?, email = ?, sector = ?, password = ? WHERE id = ?")
          .run(name, email, sector, password, userId);
      } else {
        db.prepare("UPDATE users SET name = ?, email = ?, sector = ? WHERE id = ?")
          .run(name, email, sector, userId);
      }
      req.session.userName = name;
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar perfil" });
    }
  });

  app.post("/api/logout", (req: any, res) => {
    const userId = req.session.userId;
    if (userId) {
      db.prepare("UPDATE users SET status = 'offline', last_seen = CURRENT_TIMESTAMP WHERE id = ?").run(userId);
      db.prepare("UPDATE access_logs SET logout_at = CURRENT_TIMESTAMP WHERE user_id = ? AND logout_at IS NULL").run(userId);
    }
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  // Chat Routes
  app.get("/api/chat/rooms", requireAuth, (req: any, res) => {
    const userId = req.session.userId;
    const rooms = db.prepare(`
      SELECT r.*, u.username as creator_name 
      FROM chat_rooms r 
      JOIN users u ON r.creator_id = u.id
      WHERE r.type = 'public' OR r.creator_id = ?
    `).all(userId);
    res.json(rooms);
  });

  app.post("/api/chat/rooms", requireAuth, (req: any, res) => {
    const userId = req.session.userId;
    const { name, type, is_group, password } = req.body;

    // Verify password for private creation
    if (type === 'private') {
      const dbUser: any = db.prepare("SELECT password FROM users WHERE id = ?").get(userId);
      if (dbUser.password !== password) {
        return res.status(401).json({ error: "Senha incorreta" });
      }
    }

    const access_code = type === 'private' ? Math.random().toString(36).substring(2, 8).toUpperCase() : null;
    const expires_at = type === 'private' 
      ? (is_group ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000)).toISOString()
      : null;

    const info = db.prepare(
      "INSERT INTO chat_rooms (name, type, is_group, creator_id, access_code, expires_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(name, type, is_group ? 1 : 0, userId, access_code, expires_at);
    
    res.json({ id: info.lastInsertRowid, access_code });
  });

  app.get("/api/chat/rooms/:id/messages", requireAuth, (req, res) => {
    const messages = db.prepare(`
      SELECT m.*, u.username as sender_name 
      FROM messages m 
      JOIN users u ON m.sender_id = u.id 
      WHERE m.room_id = ? 
      ORDER BY m.created_at ASC
    `).all(req.params.id);
    res.json(messages);
  });

  app.post("/api/chat/rooms/:id/messages", requireAuth, (req: any, res) => {
    const userId = req.session.userId;
    const { content } = req.body;
    db.prepare("INSERT INTO messages (room_id, sender_id, content) VALUES (?, ?, ?)").run(req.params.id, userId, content);
    res.json({ success: true });
  });

  app.post("/api/chat/rooms/join", requireAuth, (req: any, res) => {
    const { room_id, access_code, password } = req.body;
    const userId = req.session.userId;

    // Verify user password
    const dbUser: any = db.prepare("SELECT password FROM users WHERE id = ?").get(userId);
    if (dbUser.password !== password) {
      return res.status(401).json({ error: "Senha incorreta" });
    }

    const room: any = db.prepare("SELECT * FROM chat_rooms WHERE id = ?").get(room_id);
    if (!room) return res.status(404).json({ error: "Sala não encontrada" });

    if (room.type === 'private') {
      if (room.access_code !== access_code) {
        return res.status(403).json({ error: "Código de acesso inválido" });
      }
      if (new Date(room.expires_at) < new Date()) {
        return res.status(403).json({ error: "Código expirado" });
      }
    }

    res.json({ success: true });
  });

  // Log Routes
  app.get("/api/logs/access", requireAuth, (req, res) => {
    const logs = db.prepare(`
      SELECT l.*, u.username, u.status as current_status
      FROM access_logs l
      JOIN users u ON l.user_id = u.id
      ORDER BY l.login_at DESC
    `).all();
    res.json(logs);
  });

  app.get("/api/users/status", requireAuth, (req, res) => {
    const users = db.prepare("SELECT id, username, status, last_seen FROM users").all();
    res.json(users);
  });

  app.patch("/api/me/status", requireAuth, (req: any, res) => {
    const userId = req.session.userId;
    const { status } = req.body;
    db.prepare("UPDATE users SET status = ? WHERE id = ?").run(status, userId);
    res.json({ success: true });
  });

  // API Routes (Protected)
  app.get("/api/service-orders", requireAuth, (req, res) => {
    const orders = db.prepare("SELECT * FROM service_orders ORDER BY created_at DESC").all();
    res.json(orders);
  });

  app.post("/api/service-orders", requireAuth, (req, res) => {
    const { customer_name, description, priority } = req.body;
    const info = db.prepare(
      "INSERT INTO service_orders (customer_name, description, priority) VALUES (?, ?, ?)"
    ).run(customer_name, description, priority);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/service-orders/:id", requireAuth, (req, res) => {
    const { status } = req.body;
    db.prepare("UPDATE service_orders SET status = ? WHERE id = ?").run(status, req.params.id);
    res.json({ success: true });
  });

  app.get("/api/schedules", requireAuth, (req, res) => {
    const schedules = db.prepare(`
      SELECT s.*, so.customer_name 
      FROM schedules s 
      JOIN service_orders so ON s.service_order_id = so.id 
      ORDER BY s.scheduled_at ASC
    `).all();
    res.json(schedules);
  });

  // Technician Routes
  app.get("/api/technicians", requireAuth, (req, res) => {
    const technicians = db.prepare("SELECT * FROM technicians").all();
    
    // Enrich with stats
    const enriched = technicians.map((tech: any) => {
      const stats = {
        day: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders so 
          JOIN schedules s ON so.id = s.service_order_id 
          WHERE s.technician_name = ? AND so.status = 'completed' 
          AND date(so.created_at) = date('now')
        `).get(tech.name).count,
        month: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders so 
          JOIN schedules s ON so.id = s.service_order_id 
          WHERE s.technician_name = ? AND so.status = 'completed' 
          AND strftime('%m', so.created_at) = strftime('%m', 'now')
          AND strftime('%Y', so.created_at) = strftime('%Y', 'now')
        `).get(tech.name).count,
        quarter: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders so 
          JOIN schedules s ON so.id = s.service_order_id 
          WHERE s.technician_name = ? AND so.status = 'completed' 
          AND CAST((strftime('%m', so.created_at) - 1) / 3 AS INTEGER) = CAST((strftime('%m', 'now') - 1) / 3 AS INTEGER)
          AND strftime('%Y', so.created_at) = strftime('%Y', 'now')
        `).get(tech.name).count,
        year: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders so 
          JOIN schedules s ON so.id = s.service_order_id 
          WHERE s.technician_name = ? AND so.status = 'completed' 
          AND strftime('%Y', so.created_at) = strftime('%Y', 'now')
        `).get(tech.name).count
      };
      return { ...tech, stats };
    });
    
    res.json(enriched);
  });

  app.post("/api/technicians", requireAuth, (req, res) => {
    const { name, role, sector, specialty, hire_date } = req.body;
    const info = db.prepare(
      "INSERT INTO technicians (name, role, sector, specialty, hire_date) VALUES (?, ?, ?, ?, ?)"
    ).run(name, role, sector, specialty, hire_date);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/technicians/:id/satisfaction", requireAuth, (req, res) => {
    const { score } = req.body;
    db.prepare("UPDATE technicians SET satisfaction_score = ? WHERE id = ?").run(score, req.params.id);
    res.json({ success: true });
  });

  // Client Routes
  app.get("/api/clients", requireAuth, (req, res) => {
    const clients = db.prepare("SELECT * FROM clients").all();
    
    const enriched = clients.map((client: any) => {
      const stats = {
        day: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders 
          WHERE customer_name = ? AND status = 'completed' 
          AND date(created_at) = date('now')
        `).get(client.company_name).count,
        month: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders 
          WHERE customer_name = ? AND status = 'completed' 
          AND strftime('%m', created_at) = strftime('%m', 'now')
          AND strftime('%Y', created_at) = strftime('%Y', 'now')
        `).get(client.company_name).count,
        quarter: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders 
          WHERE customer_name = ? AND status = 'completed' 
          AND CAST((strftime('%m', created_at) - 1) / 3 AS INTEGER) = CAST((strftime('%m', 'now') - 1) / 3 AS INTEGER)
          AND strftime('%Y', created_at) = strftime('%Y', 'now')
        `).get(client.company_name).count,
        year: db.prepare(`
          SELECT COUNT(*) as count FROM service_orders 
          WHERE customer_name = ? AND status = 'completed' 
          AND strftime('%Y', created_at) = strftime('%Y', 'now')
        `).get(client.company_name).count
      };
      return { ...client, stats };
    });
    
    res.json(enriched);
  });

  app.post("/api/clients", requireAuth, (req, res) => {
    const { company_name, sector, representative_name, email, priority, max_response_time, contract_start_date } = req.body;
    const info = db.prepare(
      "INSERT INTO clients (company_name, sector, representative_name, email, priority, max_response_time, contract_start_date) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(company_name, sector, representative_name, email, priority, max_response_time, contract_start_date);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/clients/:id/satisfaction", requireAuth, (req, res) => {
    const { score } = req.body;
    db.prepare("UPDATE clients SET satisfaction_score = ? WHERE id = ?").run(score, req.params.id);
    res.json({ success: true });
  });

  app.post("/api/schedules", requireAuth, (req, res) => {
    const { service_order_id, technician_name, scheduled_at } = req.body;
    const info = db.prepare(
      "INSERT INTO schedules (service_order_id, technician_name, scheduled_at) VALUES (?, ?, ?)"
    ).run(service_order_id, technician_name, scheduled_at);
    res.json({ id: info.lastInsertRowid });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
