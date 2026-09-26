#!/usr/bin/env node
/**
 * H-2 Visa Scanner Pro — Utilitário de Reset de Senha
 *
 * Uso:
 *   node reset-password.js --list              # Lista todos os usuários
 *   node reset-password.js <usuario> <nova-senha>  # Redefine a senha
 *
 * Dentro do Docker:
 *   docker exec -it h2-visa-scanner node reset-password.js --list
 *   docker exec -it h2-visa-scanner node reset-password.js admin novaSenha123
 */

require("dotenv").config();
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const DB_PATH = process.env.DB_PATH || "./data/scanner.db";

if (!fs.existsSync(DB_PATH)) {
  console.error(`❌ Banco de dados não encontrado em: ${DB_PATH}`);
  console.error("   Verifique se o servidor já foi iniciado ao menos uma vez.");
  process.exit(1);
}

const db = new Database(DB_PATH);
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.log(`
╔══════════════════════════════════════════════════════╗
║       H-2 Visa Scanner Pro — Reset de Senha         ║
╚══════════════════════════════════════════════════════╝

Uso:
  node reset-password.js --list
      Lista todos os usuários cadastrados

  node reset-password.js <usuario> <nova-senha>
      Redefine a senha do usuário informado

Exemplos:
  node reset-password.js --list
  node reset-password.js admin MinhaNovaSenha@2025

Dentro do Docker:
  docker exec -it h2-visa-scanner node reset-password.js --list
  docker exec -it h2-visa-scanner node reset-password.js admin NovaSenha123
`);
  process.exit(0);
}

if (args[0] === "--list") {
  const users = db.prepare("SELECT id, username, role, active, last_login, created_at FROM users ORDER BY id").all();
  if (users.length === 0) {
    console.log("Nenhum usuário encontrado.");
    process.exit(0);
  }
  console.log("\n┌─────────────────────────────────────────────────────────────┐");
  console.log("│                      Usuários Cadastrados                   │");
  console.log("├────┬──────────────────┬─────────┬────────┬─────────────────┤");
  console.log("│ ID │ Usuário          │ Role    │ Status │ Último Login    │");
  console.log("├────┼──────────────────┼─────────┼────────┼─────────────────┤");
  for (const u of users) {
    const id = String(u.id).padEnd(2);
    const name = u.username.padEnd(16);
    const role = u.role.padEnd(7);
    const status = u.active ? "✅ Ativo" : "❌ Inativo";
    const login = u.last_login || "nunca";
    console.log(`│ ${id} │ ${name} │ ${role} │ ${status.padEnd(6)} │ ${login.substring(0, 15).padEnd(15)} │`);
  }
  console.log("└────┴──────────────────┴─────────┴────────┴─────────────────┘\n");
  process.exit(0);
}

// Reset password
const [username, newPassword] = args;

if (!username || !newPassword) {
  console.error("❌ Informe o usuário e a nova senha.");
  console.error("   Uso: node reset-password.js <usuario> <nova-senha>");
  process.exit(1);
}

if (newPassword.length < 6) {
  console.error("❌ A senha deve ter pelo menos 6 caracteres.");
  process.exit(1);
}

const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
if (!user) {
  console.error(`❌ Usuário "${username}" não encontrado.`);
  console.error("   Use --list para ver os usuários disponíveis.");
  process.exit(1);
}

const hash = bcrypt.hashSync(newPassword, 10);
db.prepare("UPDATE users SET password = ? WHERE username = ?").run(hash, username);

console.log(`\n✅ Senha do usuário "${username}" redefinida com sucesso!`);
console.log(`   Novo acesso: usuário = ${username} | senha = ${newPassword}\n`);
