const db = require('./models');

async function migrate() {
    const qi = db.sequelize.getQueryInterface();
    const DataTypes = db.Sequelize;

    // 안전하게 컬럼 추가 (이미 있으면 무시)
    async function addColumnSafe(table, column, type) {
        try {
            await qi.addColumn(table, column, type);
            console.log(`✅ Added ${table}.${column}`);
        } catch (e) {
            if (e.message && e.message.includes('already exists')) {
                console.log(`⏩ ${table}.${column} already exists, skipping`);
            } else if (e.message && e.message.includes('duplicate column')) {
                console.log(`⏩ ${table}.${column} already exists (dup), skipping`);
            } else {
                console.warn(`⚠️  ${table}.${column}: ${e.message}`);
            }
        }
    }

    // PurchaseRequests 테이블에 receivedQuantity 추가
    await addColumnSafe('PurchaseRequests', 'receivedQuantity', {
        type: DataTypes.FLOAT,
        defaultValue: 0,
        allowNull: true
    });

    // MaterialReceipts 테이블에 PurchaseRequestId 추가
    await addColumnSafe('MaterialReceipts', 'PurchaseRequestId', {
        type: DataTypes.INTEGER,
        allowNull: true
    });

    // Vendors 테이블에 address, companyType 추가
    await addColumnSafe('Vendors', 'address', { type: DataTypes.STRING, allowNull: true });
    await addColumnSafe('Vendors', 'companyType', { type: DataTypes.STRING, defaultValue: '거래처' });

    // PurchaseOrders 테이블에 deliveryLocation, VendorId 추가
    await addColumnSafe('PurchaseOrders', 'deliveryLocation', { type: DataTypes.STRING, allowNull: true });
    await addColumnSafe('PurchaseOrders', 'VendorId', { type: DataTypes.INTEGER, allowNull: true });
    await addColumnSafe('PurchaseOrders', 'deliveryDate', { type: DataTypes.STRING, allowNull: true });

    // Vendors 테이블 확인
    try {
        const [tables] = await db.sequelize.query("SELECT name FROM sqlite_master WHERE type='table'");
        console.log('\nTables:', tables.map(t => t.name).join(', '));
    } catch (e) {}

    console.log('\n✅ Migration complete!');
    process.exit(0);
}

migrate().catch(e => {
    console.error('Fatal:', e.message);
    process.exit(1);
});
