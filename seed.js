import 'dotenv/config';
import { openDb } from './db.js';
import { hashPassword } from './auth.js';

const db = openDb(process.env.DB_PATH);
const email = 'student@chdtu.edu.ua';
const { salt, hash } = hashPassword('StudentPass2026!');

db.prepare('INSERT OR IGNORE INTO users(email, salt, hash) VALUES (?, ?, ?)').run(email, salt, hash);
const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);

const existing = db.prepare('SELECT COUNT(*) AS count FROM kits WHERE owner_id = ?').get(user.id);
if (existing.count === 0) {
  const insert = db.prepare(
    'INSERT INTO kits(owner_id, name, platform, quantity, availability) VALUES (?, ?, ?, ?, ?)'
  );
  const demoKits = [
    ['Arduino Starter Kit', 'Arduino Uno', 6, 'in_stock'],
    ['Smart Car 4WD Chassis', 'Arduino Mega', 4, 'in_stock'],
    ['ESP32 Wi-Fi Telemetry Pack', 'ESP32', 5, 'in_stock'],
    ['ESP32-CAM Vision Rover', 'ESP32', 2, 'reserved'],
    ['STM32 Nucleo Motor Lab', 'STM32', 3, 'in_stock'],
    ['Raspberry Pi Pico Bot', 'Raspberry Pi', 7, 'in_stock'],
    ['Line Follower Sensor Kit', 'Arduino Uno', 0, 'out_of_stock'],
    ['Robotic Arm 4-DOF', 'Arduino Nano', 2, 'reserved'],
    ['Ultrasonic Radar Module Set', 'ESP32', 8, 'in_stock'],
    ['Soldering & Multimeter Lab Box', 'Універсальний', 5, 'in_stock']
  ];
  for (const [name, platform, quantity, availability] of demoKits) {
    insert.run(user.id, name, platform, quantity, availability);
  }
  console.log('Seeded 10 robotics kits for student@chdtu.edu.ua');
} else {
  console.log('Demo kits already exist');
}
db.close();
