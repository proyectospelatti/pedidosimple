import "dotenv/config";
import mysql from "mysql2/promise";

const config = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "",
};

if (!config.user || !config.database) {
  console.error("Faltan DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD en el entorno.");
  process.exit(1);
}

const connection = await mysql.createConnection(config);
try {
  const [pingRows] = await connection.query("SELECT DATABASE() AS db, VERSION() AS version, NOW() AS now_at");
  const [tableRows] = await connection.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = ? ORDER BY table_name ASC`,
    [config.database],
  );

  console.log("Conexion OK");
  console.table(pingRows);
  console.log("Tablas encontradas:");
  console.table(tableRows);
} finally {
  await connection.end();
}
