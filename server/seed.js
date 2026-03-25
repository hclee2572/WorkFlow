const db = require('./models');

async function seed() {
    try {
        await db.sequelize.sync({ force: true }); // Clear db

        // 1. Projects
        const p1 = await db.Project.create({
            name: '알파 타워 건설공사',
            startDate: '2023-01-01',
            endDate: '2024-12-31',
            status: 'Active'
        });

        const p2 = await db.Project.create({
            name: '베타 물류창고',
            startDate: '2023-06-01',
            status: 'Planning'
        });

        // 2. Drawings
        const d1 = await db.Drawing.create({
            ProjectId: p1.id,
            drawingNumber: 'DWG-STR-001',
            title: '기초 구조도',
            revision: 'A',
            fileUrl: '/uploads/dwg-str-001.pdf'
        });

        // 3. BM
        const bm1 = await db.BM.create({
            DrawingId: d1.id,
            materialName: 'H-Beam',
            spec: '구조용',
            size: '300x300',
            material: 'SS400',
            quantity: 50,
            unit: 'EA'
        });

        const bm2 = await db.BM.create({
            DrawingId: d1.id,
            materialName: '레미콘',
            spec: '고강도',
            size: '25-24-150',
            material: '콘크리트',
            quantity: 200,
            unit: 'm3'
        });

        // 4. Master Plan
        const t1 = await db.MasterPlan.create({
            ProjectId: p1.id,
            taskName: '기초 터파기',
            startDate: '2023-02-01',
            endDate: '2023-02-15',
            status: 'Completed'
        });

        // 5. Purchase Request
        const pr1 = await db.PurchaseRequest.create({
            BMId: bm1.id,
            quantity: 50,
            status: 'Ordered'
        });

        // 6. Purchase Order
        const po1 = await db.PurchaseOrder.create({
            vendorName: '한국철강',
            orderDate: '2023-01-15',
            deliveryDate: '2023-02-01',
            status: 'Delivered'
        });
        // Link PR to PO
        await pr1.update({ PurchaseOrderId: po1.id });

        // 7. Material Receipt
        const mr1 = await db.MaterialReceipt.create({
            PurchaseOrderId: po1.id,
            quantityReceived: 50,
            receiptDate: '2023-02-01'
        });

        // 8. Work Order
        const wo1 = await db.WorkOrder.create({
            MasterPlanId: t1.id,
            instruction: 'DWG-STR-001 도면에 따라 기초 터파기 및 콘크리트 타설',
            teamName: '알파 작업팀',
            status: 'Completed'
        });

        // 9. Quality Check
        await db.QualityCheck.create({
            WorkOrderId: wo1.id,
            inspector: '김검수',
            result: 'Pass',
            comments: '수직/수평 허용오차 만족함.'
        });

        console.log('Database seeded successfully!');
        process.exit(0);
    } catch (err) {
        console.error('Seeding failed:', err);
        process.exit(1);
    }
}

seed();
