import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const env = fs.readFileSync('.env', 'utf8');
env.split('\n').forEach(line => {
  const idx = line.indexOf('=');
  if (idx > 0) {
    const k = line.slice(0, idx).trim();
    let v = line.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    process.env[k] = v;
  }
});

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function test() {
  const tables = ['profiles', 'interviewer_personas', 'resumes', 'questions', 'sessions', 'interviews', 'reports'];
  for (const t of tables) {
    const { data, error } = await sb.from(t).select('*').limit(1);
    console.log(`Table ${t}:`, { exists: !error, code: error?.code, message: error?.message });
  }
}

test();
