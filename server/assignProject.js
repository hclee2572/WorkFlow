/**
 * 기존 도면을 "삼성전자 평택 P4 / Ph-4 그린동 배관공사" 프로젝트에 일괄 배정하는 스크립트
 * 실행: node server/assignProject.js
 */

const { Sequelize } = require('sequelize');
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false,
});

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

const Site    = require('./models/Site')(sequelize, Sequelize);
const Project = require('./models/Project')(sequelize, Sequelize);
const Drawing = require('./models/Drawing')(sequelize, Sequelize);

Site.hasMany(Project);
Project.belongsTo(Site);
Project.hasMany(Drawing);
Drawing.belongsTo(Project);

db.Site    = Site;
db.Project = Project;
db.Drawing = Drawing;

(async () => {
    await sequelize.sync({ alter: true });

    // 1. 현장 생성 (없으면)
    const [site] = await Site.findOrCreate({
        where: { name: '삼성전자 평택 P4' },
        defaults: { name: '삼성전자 평택 P4', location: '경기도 평택시' }
    });
    console.log(`✅ 현장: ${site.name} (id=${site.id})`);

    // 2. 프로젝트 생성 (없으면)
    const [project] = await Project.findOrCreate({
        where: { name: 'Ph-4 그린동 배관공사', SiteId: site.id },
        defaults: {
            name: 'Ph-4 그린동 배관공사',
            SiteId: site.id,
            status: 'Active'
        }
    });
    console.log(`✅ 프로젝트: ${project.name} (id=${project.id})`);

    // 3. 기존 도면 전체를 해당 프로젝트로 배정
    const [count] = await Drawing.update(
        { ProjectId: project.id },
        { where: {} }  // 전체 업데이트
    );
    console.log(`✅ 도면 ${count}건 → ProjectId=${project.id} 배정 완료`);

    await sequelize.close();
    console.log('완료!');
})();
