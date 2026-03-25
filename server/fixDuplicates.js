const { Sequelize } = require('sequelize');
const s = new Sequelize({ dialect: 'sqlite', storage: './database.sqlite', logging: false });

(async () => {
    // 1-a. 도면의 ProjectId=7을 id=4로 먼저 재연결 (FK constraint 해제를 위해 먼저)
    await s.query(`UPDATE Drawings SET ProjectId=4 WHERE ProjectId=7`);
    console.log('[OK] 도면들 ProjectId=7 → 4 재연결');

    // 1-b. 이제 중복 프로젝트 id=7 삭제 (원본은 id=4)
    await s.query(`DELETE FROM Projects WHERE id=7`);
    console.log('[OK] 중복 프로젝트(id=7) 삭제');

    // 2. "Invalid date" 문자열로 저장된 날짜 값 NULL로 초기화
    await s.query(`UPDATE Projects SET startDate=NULL WHERE startDate='Invalid date' OR startDate=''`);
    await s.query(`UPDATE Projects SET endDate=NULL WHERE endDate='Invalid date' OR endDate=''`);
    console.log('[OK] Invalid date 날짜 값 NULL로 정리');

    // 결과 확인
    const [rows] = await s.query(
        `SELECT p.id, p.name AS proj, p.SiteId, st.name AS site, p.startDate, p.endDate
         FROM Projects p LEFT JOIN Sites st ON p.SiteId=st.id ORDER BY p.SiteId, p.id`
    );
    console.log('\n=== 최종 프로젝트 목록 ===');
    rows.forEach(r => console.log(`  [${r.site}] ${r.proj}  (${r.startDate||'-'} ~ ${r.endDate||'-'})`));

    await s.close();
    console.log('\n완료!');
})();
