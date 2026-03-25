const { Sequelize } = require('sequelize');
const s = new Sequelize({ dialect: 'sqlite', storage: './database.sqlite', logging: false });
s.query(`
  SELECT p.id, p.name, p.SiteId, p.status, st.name as siteName 
  FROM Projects p LEFT JOIN Sites st ON p.SiteId=st.id ORDER BY p.id
`).then(([r]) => {
    console.log('=== PROJECTS ===');
    r.forEach(x => console.log(`id=${x.id} SiteId=${x.SiteId} site=[${x.siteName||'(없음)'}] name=[${x.name}]`));
    return s.query('SELECT id, name FROM Sites ORDER BY id');
}).then(([r]) => {
    console.log('\n=== SITES ===');
    r.forEach(x => console.log(`id=${x.id} name=[${x.name}]`));
    s.close();
});
