const { execSync } = require('child_process');
const path = require('path');

const cwd = path.resolve(__dirname, '..');
const cred = execSync('git credential fill', { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8' });
const user = (cred.match(/username=(.*)/) || [])[1].trim();
const token = (cred.match(/password=(.*)/) || [])[1].trim();
if (!token) throw new Error('no github token');

const repoName = 'xsports-football';

async function main() {
  const created = await fetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'xsports' },
    body: JSON.stringify({ name: repoName, description: '休闲体育 · 足球赛事平台（Express + Supabase）', private: false, has_issues: false, has_wiki: false }),
  });
  const body = await created.json();
  if (created.status === 201) console.log('repo created', body.full_name, body.html_url);
  else if (body.errors && String(body.errors[0].message).includes('already exists')) console.log('repo exists');
  else console.log('create status', created.status, JSON.stringify(body).slice(0, 200));

  const full = (body.full_name || user + '/' + repoName);
  const remote = `https://${user}:${token}@github.com/${full}.git`;
  try { execSync('git remote remove origin', { cwd, stdio: 'ignore' }); } catch (e) {}
  execSync(`git remote add origin ${remote}`, { cwd });
  execSync('git push -u origin main --force', { cwd, stdio: 'inherit' });
  console.log('pushed https://github.com/' + full);
}
main().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
