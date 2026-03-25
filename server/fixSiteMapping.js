const { Sequelize } = require('sequelize');
const s = new Sequelize({ dialect: 'sqlite', storage: './database.sqlite', logging: false });

(async () => {
    // 현장-프로젝트 정확한 매핑 재설정
    // Sites: 2=삼성전자 평택, 3=용인 하이닉스, 4=탕정, 5=삼성전자 평택 P4
    const updates = [
        // P4가 이름에 있는 프로젝트 → 삼성전자 평택 P4 (id=5)
        { sql: `UPDATE Projects SET SiteId=5 WHERE id=4`, note: 'P4 Ph-4 그린동 배관공사 → 삼성전자 평택 P4' },
        { sql: `UPDATE Projects SET SiteId=5 WHERE id=7`, note: 'Ph-4 그린동 배관공사 → 삼성전자 평택 P4' },
        // SDC A3 → 삼성전자 평택 (id=2)
        { sql: `UPDATE Projects SET SiteId=2 WHERE id=5`, note: 'SDC A3 LOB UPW 공사 → 삼성전자 평택' },
        // Y1 → 용인 하이닉스 (id=3)
        { sql: `UPDATE Projects SET SiteId=3 WHERE id=6`, note: 'Y1 Ph-1 WWT 시스템 기계 → 용인 하이닉스' },
    ];

    for (const u of updates) {
        await s.query(u.sql);
        console.log('[OK]', u.note);
    }

    // 결과 확인
    const [rows] = await s.query(
        `SELECT p.id, p.name AS proj, p.SiteId, st.name AS site 
         FROM Projects p LEFT JOIN Sites st ON p.SiteId=st.id ORDER BY p.SiteId, p.id`
    );
    console.log('\n=== 최종 배정 결과 ===');
    rows.forEach(r => console.log(`  Site[${r.SiteId}] ${r.site}  >  proj[${r.id}] ${r.proj}`));

    await s.close();
    console.log('\n완료!');
})();
