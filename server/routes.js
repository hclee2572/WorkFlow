const express = require('express');
const router = express.Router();
const db = require('./models');
const { Op } = require('sequelize');

// --- Sites (현장) ---
router.get('/sites', async (req, res) => {
    try {
        const sites = await db.Site.findAll({ order: [['name', 'ASC']] });
        res.json(sites);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/sites', async (req, res) => {
    try {
        const site = await db.Site.create(req.body);
        res.json(site);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/sites/:id', async (req, res) => {
    try {
        await db.Site.update(req.body, { where: { id: req.params.id } });
        res.json(await db.Site.findByPk(req.params.id));
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/sites/:id', async (req, res) => {
    try {
        await db.Site.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) {
        if (e.name === 'SequelizeForeignKeyConstraintError' || e.message.includes('SQLITE_CONSTRAINT')) {
            return res.status(400).json({ error: '이 현장에 등록된 프로젝트나 관련 데이터가 있어 삭제할 수 없습니다. 프로젝트를 먼저 삭제해주세요.' });
        }
        res.status(500).json({ error: e.message }); 
    }
});

// --- Projects ---
router.get('/projects', async (req, res) => {
    try {
        const where = {};
        if (req.query.SiteId) where.SiteId = req.query.SiteId;
        const projects = await db.Project.findAll({
            where,
            include: [{ model: db.Site, attributes: ['id', 'name'] }],
            order: [['name', 'ASC']]
        });
        res.json(projects);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/projects', async (req, res) => {
    try {
        const project = await db.Project.create(req.body);
        res.json(project);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/projects/:id', async (req, res) => {
    try {
        await db.Project.update(req.body, { where: { id: req.params.id } });
        res.json(await db.Project.findByPk(req.params.id));
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/projects/:id', async (req, res) => {
    try {
        await db.Project.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { 
        if (e.name === 'SequelizeForeignKeyConstraintError' || e.message.includes('SQLITE_CONSTRAINT')) {
            return res.status(400).json({ error: '이 프로젝트에 등록된 도면이나 관련 데이터가 있어 삭제할 수 없습니다. 관련 데이터를 먼저 삭제해주세요.' });
        }
        res.status(500).json({ error: e.message }); 
    }
});

const multer = require('multer');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// 엑셀 업로드용 (임시 파일)
const upload = multer({ dest: 'uploads/' });

// CAD 파일용: 원본 파일명 보존
const cadStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, 'uploads', 'cad');
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        // 충돌 방지: id_timestamp_원본파일명
        const safe = file.originalname.replace(/[^a-zA-Z0-9._\-가-힣]/g, '_');
        cb(null, `${req.params.id}_${Date.now()}_${safe}`);
    }
});
const cadUpload = multer({
    storage: cadStorage,
    fileFilter: (req, file, cb) => {
        const allowed = ['.dwg', '.dxf', '.pdf', '.dwf', '.step', '.stp', '.igs', '.iges'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) cb(null, true);
        else cb(new Error('지원하지 않는 파일 형식입니다. (.dwg .dxf .pdf .step 등)'));
    }
});

// --- Drawings ---

// 리비전 자동 증가 헬퍼: A→B→C, 0→1→2 등 지원
function nextRevision(current) {
    if (!current) return 'A';
    const s = current.trim();
    // 숫자 리비전
    if (/^\d+$/.test(s)) return String(parseInt(s, 10) + 1);
    // 알파벳 리비전 (A→B, Z→AA 등)
    const upper = s.toUpperCase();
    if (/^[A-Z]+$/.test(upper)) {
        const chars = upper.split('');
        let carry = true;
        for (let i = chars.length - 1; i >= 0 && carry; i--) {
            if (chars[i] === 'Z') { chars[i] = 'A'; }
            else { chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1); carry = false; }
        }
        if (carry) chars.unshift('A');
        return chars.join('');
    }
    return s + '-1';
}

// 같은 drawingNumber의 최신 리비전을 찾아 다음 리비전을 반환
async function resolveRevision(drawingNumber, inputRevision) {
    const existing = await db.Drawing.findAll({ where: { drawingNumber } });
    if (!existing.length) return inputRevision || 'A';
    // 기존 리비전이 있으면 최신 리비전 기반으로 자동 증가
    const latest = existing[existing.length - 1].revision;
    return nextRevision(latest);
}

router.get('/drawings', async (req, res) => {
    try {
        const where = {};
        if (req.query.ProjectId) where.ProjectId = req.query.ProjectId;
        const drawings = await db.Drawing.findAll({
            where,
            include: [{ model: db.Project, include: [{ model: db.Site, attributes: ['id', 'name'] }] }],
            order: [['drawingNumber', 'ASC'], ['createdAt', 'ASC']]
        });
        res.json(drawings);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/drawings/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);

        console.log('Received Excel Upload');
        console.log('Sheet Name:', sheetName);
        console.log('First Row (Headers/Data):', data[0]);

        if (!data || data.length === 0) {
            return res.status(400).json({ error: 'Excel file is empty or could not be parsed.' });
        }

        const createdDrawings = [];
        for (const row of data) {
            const keys = Object.keys(row);
            const findVal = (patterns) => {
                const key = keys.find(k => patterns.some(p => k.toLowerCase().replace(/\s/g, '').includes(p.toLowerCase())));
                return key ? row[key] : null;
            };

            const drawingNumber = findVal(['drawingno', '도면번호', 'number', 'no']);
            const title = findVal(['title', '제목', 'name', '명']);
            const inputRev = findVal(['revision', '개정', 'rev']);

            if (drawingNumber) {
                const dn = String(drawingNumber);
                const rev = await resolveRevision(dn, inputRev);
                const drawing = await db.Drawing.create({
                    drawingNumber: dn,
                    title: title ? String(title) : 'Untitled',
                    revision: rev,
                    ProjectId: req.body.ProjectId || null
                });
                createdDrawings.push(drawing);
            }
        }

        if (createdDrawings.length === 0) {
            console.log('No valid drawings found in data:', data);
            return res.status(400).json({
                error: '유효한 도면 데이터를 찾을 수 없습니다. 컬럼명을 확인해주세요 (예: 도면번호, 제목).',
                debugData: data[0]
            });
        }

        res.json(createdDrawings);
    } catch (error) {
        console.error('Upload processing failed:', error);
        res.status(500).json({ error: 'Failed to process file: ' + error.message });
    }
});

router.post('/drawings/paste', async (req, res) => {
    try {
        const { rows, ProjectId } = req.body;
        if (!rows || !Array.isArray(rows) || rows.length === 0) {
            return res.status(400).json({ error: '저장할 데이터가 없습니다.' });
        }
        const created = [];
        for (const row of rows) {
            if (row.drawingNumber) {
                const dn = String(row.drawingNumber).trim();
                const rev = await resolveRevision(dn, row.revision);
                const drawing = await db.Drawing.create({
                    drawingNumber: dn,
                    title: row.title ? String(row.title).trim() : 'Untitled',
                    revision: rev,
                    ProjectId: ProjectId || null
                });
                created.push(drawing);
            }
        }
        if (created.length === 0) {
            return res.status(400).json({ error: '유효한 도면번호가 없습니다.' });
        }
        res.json(created);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: '붙여넣기 저장 실패: ' + e.message });
    }
});

router.post('/drawings', async (req, res) => {
    try {
        const { drawingNumber, title, revision, ProjectId } = req.body;
        const rev = await resolveRevision(drawingNumber, revision);
        const drawing = await db.Drawing.create({ drawingNumber, title, revision: rev, ProjectId: ProjectId || null });
        res.json(drawing);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 도면 수정
router.put('/drawings/:id', async (req, res) => {
    try {
        const { drawingNumber, title, revision } = req.body;
        await db.Drawing.update(
            { drawingNumber, title, revision },
            { where: { id: req.params.id } }
        );
        const updated = await db.Drawing.findByPk(req.params.id);
        res.json(updated);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 도면 삭제 (cascade: BM → PR 함께 삭제)
router.delete('/drawings/:id', async (req, res) => {
    try {
        // 1. 해당 도면의 모든 BM 조회
        const bms = await db.BM.findAll({ where: { DrawingId: req.params.id } });
        const bmIds = bms.map(b => b.id);
        // 2. BM에 연결된 PR 삭제
        if (bmIds.length > 0) {
            await db.PurchaseRequest.destroy({ where: { BMId: bmIds } });
        }
        // 3. BM 삭제
        await db.BM.destroy({ where: { DrawingId: req.params.id } });
        // 4. 도면 삭제
        await db.Drawing.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: '도면 삭제 실패: ' + e.message });
    }
});

// CAD 파일 업로드 — POST /api/drawings/:id/file
router.post('/drawings/:id/file', cadUpload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: '파일이 없습니다.' });
        const drawing = await db.Drawing.findByPk(req.params.id);
        if (!drawing) return res.status(404).json({ error: '도면을 찾을 수 없습니다.' });

        // 이전 파일 삭제
        if (drawing.fileUrl) {
            const oldPath = path.join(__dirname, 'uploads', 'cad', path.basename(drawing.fileUrl));
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        // DB에 파일 경로 저장 (상대 URL)
        const fileUrl = `/files/cad/${req.file.filename}`;
        await drawing.update({ fileUrl, fileName: req.file.originalname });
        res.json({ success: true, fileUrl, fileName: req.file.originalname });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'CAD 파일 업로드 실패: ' + e.message });
    }
});

// CAD 파일 다운로드 — GET /api/drawings/:id/file
router.get('/drawings/:id/file', async (req, res) => {
    try {
        const drawing = await db.Drawing.findByPk(req.params.id);
        if (!drawing || !drawing.fileUrl) return res.status(404).json({ error: '파일이 없습니다.' });
        const filePath = path.join(__dirname, 'uploads', 'cad', path.basename(drawing.fileUrl));
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: '파일을 찾을 수 없습니다.' });
        res.download(filePath, drawing.fileName || path.basename(filePath));
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- BMs (Bill of Materials) ---
router.get('/bms', async (req, res) => {
    const where = {};
    if (req.query.DrawingId) {
        where.DrawingId = req.query.DrawingId;
    }
    const bms = await db.BM.findAll({
        where,
        include: [db.Drawing, db.PurchaseRequest]
    });
    res.json(bms);
});

// Bulk Upsert (Save)
router.post('/bms/save', async (req, res) => {
    try {
        const { changes } = req.body; // Array of objects
        if (!changes || !Array.isArray(changes)) return res.status(400).json({ error: 'Invalid data' });

        const results = [];
        for (const item of changes) {
            if (item.id) {
                // Update
                await db.BM.update(item, { where: { id: item.id } });
                results.push(item);
            } else {
                // Create
                const newBm = await db.BM.create(item);
                results.push(newBm);
            }
        }
        res.json(results);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to save changes' });
    }
});

// Bulk Delete (cascade: PR도 함께 삭제)
router.delete('/bms', async (req, res) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: 'Invalid IDs' });

        // 해당 BM에 연결된 PR 먼저 삭제
        await db.PurchaseRequest.destroy({ where: { BMId: ids } });
        await db.BM.destroy({ where: { id: ids } });
        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete BMs' });
    }
});

router.post('/bms', async (req, res) => {
    const bm = await db.BM.create(req.body);
    res.json(bm);
});

router.post('/bms/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file || !req.body.DrawingId) {
            return res.status(400).json({ error: 'File or DrawingId missing' });
        }

        const workbook = xlsx.readFile(req.file.path);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = xlsx.utils.sheet_to_json(sheet);
        const drawingId = req.body.DrawingId;

        const createdBms = [];
        for (const row of data) {
            // Mapping: Item->materialName, Spec->spec, Size->size, Unit->unit, Qty->quantity, Material->material
            const keys = Object.keys(row);
            const findVal = (patterns) => {
                const key = keys.find(k => patterns.some(p => k.toLowerCase().replace(/\s/g, '').includes(p.toLowerCase())));
                return key ? row[key] : null;
            };

            const materialName = findVal(['item', '품목', 'name']);
            const spec = findVal(['spec', '규격', '세부사항', 'detail']);
            const size = findVal(['size', '사이즈', '크기']);
            const material = findVal(['material', '재질']);
            const unit = findVal(['unit', '단위']) || 'EA';
            const quantity = findVal(['quantity', 'qty', '수량']);

            if (materialName && quantity) {
                const bm = await db.BM.create({
                    DrawingId: drawingId,
                    materialName: String(materialName),
                    spec: String(spec || ''),
                    size: String(size || ''),
                    material: String(material || ''),
                    quantity: parseFloat(quantity),
                    unit: String(unit)
                });
                createdBms.push(bm);
            }
        }
        res.json(createdBms);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to upload BM' });
    }
});

router.post('/purchase-requests/bulk', async (req, res) => {
    try {
        const { items } = req.body; // [{ BMId, quantity, deliveryDate, deliveryLocation, isUrgent }]
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'Invalid items' });
        }

        const createdPrs = [];
        for (const item of items) {
            const bm = await db.BM.findByPk(item.BMId);
            if (bm) {
                const pr = await db.PurchaseRequest.create({
                    BMId: bm.id,
                    quantity: item.quantity ?? bm.quantity,
                    status: 'Pending',
                    deliveryDate: item.deliveryDate || null,
                    deliveryLocation: item.deliveryLocation || null,
                    isUrgent: item.isUrgent === true
                });
                createdPrs.push(pr);
            }
        }
        res.json(createdPrs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create PRs' });
    }
});

// --- Master Plan ---
router.get('/masterplans', async (req, res) => {
    try {
        const plans = await db.MasterPlan.findAll({
            include: [db.Project, db.WorkOrder],
            order: [['startDate', 'ASC']]
        });
        res.json(plans);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/masterplans', async (req, res) => {
    try {
        const plan = await db.MasterPlan.create(req.body);
        res.json(plan);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/masterplans/:id', async (req, res) => {
    try {
        await db.MasterPlan.update(req.body, { where: { id: req.params.id } });
        const plan = await db.MasterPlan.findByPk(req.params.id, { include: [db.WorkOrder] });
        res.json(plan);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/masterplans/:id', async (req, res) => {
    try {
        await db.MasterPlan.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Purchase Requests ---
router.get('/purchase-requests', async (req, res) => {
    const prs = await db.PurchaseRequest.findAll({
        include: [
            {
                model: db.BM,
                include: [
                    {
                        model: db.Drawing,
                        include: [
                            {
                                model: db.Project,
                                include: [db.Site]
                            }
                        ]
                    }
                ]
            }
        ]
    });
    res.json(prs);
});

router.post('/purchase-requests', async (req, res) => {
    const pr = await db.PurchaseRequest.create(req.body);
    res.json(pr);
});

// PR 취소 — BM이 다시 발주 가능 상태로 돌아감
router.put('/purchase-requests/:id/cancel', async (req, res) => {
    try {
        const pr = await db.PurchaseRequest.findByPk(req.params.id);
        if (!pr) return res.status(404).json({ error: 'PR을 찾을 수 없습니다.' });
        await pr.update({ status: 'Cancelled', PurchaseOrderId: null });
        res.json({ success: true });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'PR 취소 실패: ' + e.message });
    }
});

// --- Purchase Orders ---
router.get('/purchase-orders', async (req, res) => {
    try {
        const pos = await db.PurchaseOrder.findAll({
            include: [
                {
                    model: db.PurchaseRequest,
                    include: [
                        {
                            model: db.BM,
                            include: [{
                                model: db.Drawing,
                                include: [{
                                    model: db.Project,
                                    include: [db.Site]
                                }]
                            }]
                        }
                    ]
                }
            ],
            order: [['createdAt', 'DESC']]
        });
        res.json(pos);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.post('/purchase-orders', async (req, res) => {
    const po = await db.PurchaseOrder.create(req.body);
    // Link PRs to this PO
    if (req.body.requestIds) {
        await db.PurchaseRequest.update({ PurchaseOrderId: po.id, status: 'Ordered' }, {
            where: { id: req.body.requestIds }
        });
    }
    res.json(po);
});

// PO 취소 — 포함된 PR들을 다시 Pending으로 복원
router.put('/purchase-orders/:id/cancel', async (req, res) => {
    try {
        const po = await db.PurchaseOrder.findByPk(req.params.id);
        if (!po) return res.status(404).json({ error: 'PO를 찾을 수 없습니다.' });
        // PR들을 Pending으로 복원하고 PO 연결 해제
        await db.PurchaseRequest.update(
            { status: 'Pending', PurchaseOrderId: null },
            { where: { PurchaseOrderId: po.id } }
        );
        // PO 상태 취소
        await po.update({ status: 'Cancelled' });
        res.json({ success: true });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'PO 취소 실패: ' + e.message });
    }
});

// --- Material Receipts (입고) ---
router.get('/material-receipts', async (req, res) => {
    const receipts = await db.MaterialReceipt.findAll({
        include: [{
            model: db.PurchaseOrder,
            include: [{
                model: db.PurchaseRequest,
                include: [{ model: db.BM }]
            }]
        }],
        order: [['createdAt', 'DESC']]
    });
    res.json(receipts);
});

// 입고 확인 처리: MaterialReceipt 생성 + MaterialStock 업서트 + PO 상태 업데이트
router.post('/material-receipts', async (req, res) => {
    try {
        const { PurchaseOrderId, quantityReceived, location, materialName, spec, size, material, unit } = req.body;

        // 1. Create receipt record
        const receipt = await db.MaterialReceipt.create({
            PurchaseOrderId,
            quantityReceived,
            location: location || '창고 A',
            receiptDate: new Date()
        });

        // 2. Upsert MaterialStock (find existing stock for this item or create new)
        const stockKey = { materialName, spec: spec || '', size: size || '', material: material || '', unit: unit || 'EA' };
        let stock = await db.MaterialStock.findOne({ where: stockKey });
        if (stock) {
            stock.totalReceived += parseFloat(quantityReceived);
            stock.location = location || stock.location;
            await stock.save();
        } else {
            stock = await db.MaterialStock.create({
                ...stockKey,
                totalReceived: parseFloat(quantityReceived),
                totalIssued: 0,
                location: location || '창고 A'
            });
        }

        // 3. Update PO status to Delivered
        await db.PurchaseOrder.update({ status: 'Delivered' }, { where: { id: PurchaseOrderId } });

        res.json({ receipt, stock });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: '입고 처리 중 오류가 발생했습니다: ' + error.message });
    }
});

// --- Material Stock (재고 현황) ---
router.get('/material-stocks', async (req, res) => {
    try {
        const stocks = await db.MaterialStock.findAll({
            include: [db.MaterialIssue],
            order: [['materialName', 'ASC']]
        });
        res.json(stocks);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Material Issues (출고) ---
router.get('/material-issues', async (req, res) => {
    try {
        const issues = await db.MaterialIssue.findAll({
            include: [db.MaterialStock],
            order: [['issueDate', 'DESC']]
        });
        res.json(issues);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/material-issues', async (req, res) => {
    try {
        const { MaterialStockId, issuedTo, quantity, purpose } = req.body;
        const stock = await db.MaterialStock.findByPk(MaterialStockId);
        if (!stock) return res.status(404).json({ error: '재고 항목을 찾을 수 없습니다.' });

        const currentStock = stock.totalReceived - stock.totalIssued;
        if (parseFloat(quantity) > currentStock) {
            return res.status(400).json({ error: `재고 부족: 현재 잔량 ${currentStock} ${stock.unit}` });
        }

        const issue = await db.MaterialIssue.create({
            MaterialStockId,
            issuedTo: issuedTo || '공사팀',
            quantity: parseFloat(quantity),
            purpose: purpose || '',
            issueDate: new Date()
        });

        stock.totalIssued += parseFloat(quantity);
        await stock.save();

        res.json({ issue, stock });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: '출고 처리 중 오류가 발생했습니다: ' + error.message });
    }
});

// PATCH PO status
router.patch('/purchase-orders/:id/status', async (req, res) => {
    try {
        await db.PurchaseOrder.update({ status: req.body.status }, { where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Work Orders ---
router.get('/work-orders', async (req, res) => {
    const wos = await db.WorkOrder.findAll({ include: db.MasterPlan });
    res.json(wos);
});

// 검수 대상 작업지시서 목록 — 반드시 /:id 라우트보다 먼저!
router.get('/work-orders/inspect-ready', async (req, res) => {
    try {
        const wos = await db.WorkOrder.findAll({
            where: { status: ['InspectReady', 'In Progress', 'Assigned'] },
            include: [db.MasterPlan],
            order: [['createdAt', 'DESC']]
        });
        res.json(wos);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PATCH WorkOrder status
router.patch('/work-orders/:id/status', async (req, res) => {
    try {
        await db.WorkOrder.update({ status: req.body.status }, { where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/work-orders', async (req, res) => {
    try {
        const wo = await db.WorkOrder.create(req.body);
        res.json(wo);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/work-orders/:id', async (req, res) => {
    try {
        await db.WorkOrder.update(req.body, { where: { id: req.params.id } });
        const wo = await db.WorkOrder.findByPk(req.params.id, { include: [db.MasterPlan] });
        res.json(wo);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/work-orders/:id', async (req, res) => {
    try {
        await db.WorkOrder.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Quality Checks ---
router.get('/quality-checks', async (req, res) => {
    try {
        const qcs = await db.QualityCheck.findAll({
            include: [{
                model: db.WorkOrder,
                include: [db.MasterPlan]
            }],
            order: [['checkDate', 'DESC']]
        });
        res.json(qcs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


router.post('/quality-checks', async (req, res) => {
    try {
        const { WorkOrderId, result, inspector, comments, checkItems, category } = req.body;
        const qc = await db.QualityCheck.create({
            WorkOrderId,
            result: result || 'Pending',
            inspector,
            comments,
            checkItems: typeof checkItems === 'object' ? JSON.stringify(checkItems) : (checkItems || '[]'),
            category: category || 'process',
            checkDate: new Date()
        });

        // Update WorkOrder status based on result
        if (result === 'Pass') {
            await db.WorkOrder.update({ status: 'Completed' }, { where: { id: WorkOrderId } });
        } else if (result === 'Fail') {
            await db.WorkOrder.update({ status: 'In Progress' }, { where: { id: WorkOrderId } });
        } else {
            await db.WorkOrder.update({ status: 'InspectReady' }, { where: { id: WorkOrderId } });
        }

        res.json(qc);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: '검수 기록 생성 실패: ' + error.message });
    }
});

router.put('/quality-checks/:id', async (req, res) => {
    try {
        const { result, comments, checkItems, inspector } = req.body;
        const qc = await db.QualityCheck.findByPk(req.params.id);
        if (!qc) return res.status(404).json({ error: '검수 기록을 찾을 수 없습니다.' });

        await qc.update({
            result,
            comments,
            inspector,
            checkItems: typeof checkItems === 'object' ? JSON.stringify(checkItems) : checkItems,
            checkDate: new Date()
        });

        // Sync WorkOrder status
        if (result === 'Pass') {
            await db.WorkOrder.update({ status: 'Completed' }, { where: { id: qc.WorkOrderId } });
        } else if (result === 'Fail') {
            await db.WorkOrder.update({ status: 'In Progress' }, { where: { id: qc.WorkOrderId } });
        }

        res.json(qc);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: '검수 기록 업데이트 실패: ' + error.message });
    }
});

router.delete('/quality-checks/:id', async (req, res) => {
    try {
        await db.QualityCheck.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PATCH WorkOrder status
router.patch('/work-orders/:id/status', async (req, res) => {
    try {
        await db.WorkOrder.update({ status: req.body.status }, { where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Dashboard Stats (실데이터) ---
router.get('/stats', async (req, res) => {
    try {
        const activeProjects = await db.Project.count();
        const pendingPRs = await db.PurchaseRequest.count({ where: { status: 'Pending' } });

        // 재고 부족 자재 알림 (잔량 < 입고량의 20%)
        const stocks = await db.MaterialStock.findAll();
        const materialAlerts = stocks.filter(s => {
            const current = s.totalReceived - s.totalIssued;
            return s.totalReceived > 0 && (current / s.totalReceived) <= 0.2;
        }).length;

        // 품질 합격률
        const totalQc = await db.QualityCheck.count();
        const passQc = await db.QualityCheck.count({ where: { result: 'Pass' } });
        const passRate = totalQc > 0 ? Math.round((passQc / totalQc) * 100) : 0;

        // 추가 실시간 지표
        const totalWo = await db.WorkOrder.count();
        const completedWo = await db.WorkOrder.count({ where: { status: 'Completed' } });
        const activePos = await db.PurchaseOrder.count({ where: { status: 'Ordered' } });
        const pendingDeliveries = await db.Delivery.count({ where: { status: ['Scheduled', 'InTransit'] } });
        const completedDeliveries = await db.Delivery.count({ where: { status: 'Delivered' } });

        // 최근 5개 작업지시서
        const recentWos = await db.WorkOrder.findAll({
            include: [db.MasterPlan],
            order: [['createdAt', 'DESC']],
            limit: 5
        });

        // 마스터 플랜 현황
        const planStats = {
            total: await db.MasterPlan.count(),
            inProgress: await db.MasterPlan.count({ where: { status: 'In Progress' } }),
            delayed: await db.MasterPlan.count({ where: { status: 'Delayed' } }),
            completed: await db.MasterPlan.count({ where: { status: 'Completed' } }),
        };

        res.json({
            activeProjects,
            pendingPRs,
            materialAlerts,
            passRate,
            totalWo,
            completedWo,
            activePos,
            pendingDeliveries,
            completedDeliveries,
            recentWos,
            planStats
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

// --- Delivery (납품) ---
router.get('/deliveries', async (req, res) => {
    try {
        const deliveries = await db.Delivery.findAll({ order: [['deliveryDate', 'DESC']] });
        res.json(deliveries);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/deliveries', async (req, res) => {
    try {
        const { deliveryNumber, recipient, deliverySite, deliveryDate, status, notes, items } = req.body;

        // Auto-generate DN number if not provided
        const count = await db.Delivery.count();
        const dn = deliveryNumber || `DN-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

        const delivery = await db.Delivery.create({
            deliveryNumber: dn,
            recipient,
            deliverySite: deliverySite || '',
            deliveryDate,
            status: status || 'Scheduled',
            notes: notes || '',
            items: typeof items === 'object' ? JSON.stringify(items) : (items || '[]')
        });
        res.json(delivery);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: '납품 등록 실패: ' + e.message });
    }
});

router.put('/deliveries/:id', async (req, res) => {
    try {
        const { items, ...rest } = req.body;
        const payload = { ...rest };
        if (items !== undefined) payload.items = typeof items === 'object' ? JSON.stringify(items) : items;
        await db.Delivery.update(payload, { where: { id: req.params.id } });
        const delivery = await db.Delivery.findByPk(req.params.id);
        res.json(delivery);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/deliveries/:id/status', async (req, res) => {
    try {
        await db.Delivery.update({ status: req.body.status }, { where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/deliveries/:id', async (req, res) => {
    try {
        await db.Delivery.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Vendors (발주처) ---
router.get('/vendors', async (req, res) => {
    try {
        const vendors = await db.Vendor.findAll({ order: [['companyName', 'ASC']] });
        res.json(vendors);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/vendors', async (req, res) => {
    try {
        const vendor = await db.Vendor.create(req.body);
        res.json(vendor);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/vendors/:id', async (req, res) => {
    try {
        await db.Vendor.update(req.body, { where: { id: req.params.id } });
        res.json(await db.Vendor.findByPk(req.params.id));
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/vendors/:id', async (req, res) => {
    try {
        await db.Vendor.destroy({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// PO 생성 — isQuote 플래그로 견적요청/발주 구분
router.post('/purchase-orders/create', async (req, res) => {
    try {
        const { VendorId, deliveryDate, deliveryLocation, requestIds, isQuote } = req.body;
        const vendor = VendorId ? await db.Vendor.findByPk(VendorId) : null;
        const status = isQuote ? 'QuoteRequested' : 'Ordered';
        const po = await db.PurchaseOrder.create({
            vendorName: vendor ? vendor.companyName : (req.body.vendorName || '미지정'),
            VendorId: VendorId || null,
            orderDate: new Date(),
            deliveryDate: deliveryDate || null,
            deliveryLocation: deliveryLocation || '',
            status
        });
        if (requestIds && requestIds.length > 0) {
            await db.PurchaseRequest.update(
                { PurchaseOrderId: po.id, status: isQuote ? 'Pending' : 'Ordered' },
                { where: { id: requestIds } }
            );
        }
        res.json(po);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// 발주서 이메일 발송
router.post('/purchase-orders/:id/send-email', async (req, res) => {
    try {
        const nodemailer = require('nodemailer');
        const po = await db.PurchaseOrder.findByPk(req.params.id, {
            include: [{
                model: db.PurchaseRequest,
                include: [{ model: db.BM, include: [db.Drawing] }]
            }, db.Vendor]
        });
        if (!po) return res.status(404).json({ error: '발주서를 찾을 수 없습니다.' });
        if (!po.Vendor?.email) return res.status(400).json({ error: '발주처 이메일이 없습니다.' });

        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            return res.status(200).json({ success: false, message: '이메일 설정(EMAIL_USER/EMAIL_PASS)이 없어 발송을 건너뜁니다.' });
        }

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
        });

        const isQuote = po.status === 'QuoteRequested';
        const docType = isQuote ? '견적요청서' : '발주서';
        const docColor = isQuote ? '#7c3aed' : '#1e3a5f';

        const itemRows = po.PurchaseRequests.map(pr => `
            <tr>
                <td style="padding:6px 10px;border-bottom:1px solid #eee">${pr.BM?.Drawing?.drawingNumber || '-'}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee">${pr.BM?.materialName || '-'}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee">${pr.BM?.material || '-'}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee">${pr.BM?.spec || '-'}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right">${pr.quantity}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:center">${pr.BM?.unit || 'EA'}</td>
                ${isQuote ? '<td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right">-</td>' : ''}
            </tr>`).join('');

        const deliverySection = isQuote
            ? `<tr><td style="color:#666">견적 회신 기한</td><td><strong style="color:#7c3aed">${po.deliveryDate || '협의'}</strong></td></tr>`
            : `<tr><td style="color:#666">납기 요청일</td><td><strong style="color:#c0392b">${po.deliveryDate || '미지정'}</strong></td></tr>
               <tr><td style="color:#666">입고 장소</td><td>${po.deliveryLocation || '-'}</td></tr>`;

        const html = `
        <div style="font-family:Arial,sans-serif;max-width:700px;margin:0 auto">
            <h2 style="color:${docColor};border-bottom:2px solid ${docColor};padding-bottom:8px">${isQuote ? '📋' : '📦'} ${docType}</h2>
            <table style="width:100%;margin-bottom:20px">
                <tr><td style="color:#666;width:120px">거래처</td><td><strong>${po.Vendor?.companyName || po.vendorName}</strong></td></tr>
                <tr><td style="color:#666">담당자</td><td>${po.Vendor?.contactName || '-'}</td></tr>
                <tr><td style="color:#666">${isQuote ? '요청일' : '발주일'}</td><td>${new Date(po.orderDate).toLocaleDateString('ko-KR')}</td></tr>
                ${deliverySection}
            </table>
            <table style="width:100%;border-collapse:collapse">
                <thead>
                    <tr style="background:#1e3a5f;color:white">
                        <th style="padding:8px 10px;text-align:left">도면번호</th>
                        <th style="padding:8px 10px;text-align:left">품목</th>
                        <th style="padding:8px 10px;text-align:left">재질</th>
                        <th style="padding:8px 10px;text-align:left">규격</th>
                        <th style="padding:8px 10px;text-align:right">수량</th>
                        <th style="padding:8px 10px;text-align:center">단위</th>
                    </tr>
                </thead>
                <tbody>${itemRows}</tbody>
            </table>
            <p style="margin-top:20px;color:#555">위 물품을 <strong>${po.deliveryDate || '협의 일정'}</strong>까지 <strong>${po.deliveryLocation || '협의 장소'}</strong>로 납품하여 주시기 바랍니다.</p>
            <p style="color:#999;font-size:12px">본 발주서는 자동 발송된 메일입니다.</p>
        </div>`;

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: po.Vendor.email,
            subject: `[${docType}] ${po.Vendor.companyName} — ${new Date(po.orderDate).toLocaleDateString('ko-KR')}`,
            html
        });

        res.json({ success: true, message: `${po.Vendor.email}로 ${docType}이 발송되었습니다.` });
    } catch (e) {
        console.error('Email send error:', e);
        res.status(500).json({ error: '이메일 발송 실패: ' + e.message });
    }
});

// ─── 입고수량 체크 API (중간 저장 전용) ─────────────────────────
// PR.receivedQuantity만 누적 저장. MaterialStock 반영 없음.
// POST /api/purchase-orders/:id/check-quantities
// body: { items: [{ prId, qty }] }
router.post('/purchase-orders/:id/check-quantities', async (req, res) => {
    try {
        const { items } = req.body;
        if (!items || items.length === 0)
            return res.status(400).json({ error: '수량 정보가 없습니다.' });

        const po = await db.PurchaseOrder.findByPk(req.params.id, {
            include: [{ model: db.PurchaseRequest }]
        });
        if (!po) return res.status(404).json({ error: '발주서를 찾을 수 없습니다.' });

        // instance.update 대신 직접 UPDATE 쿼리 — SQLite 컬럼 인식 안정성
        for (const item of items) {
            const pr = po.PurchaseRequests.find(p => p.id === item.prId);
            if (!pr) continue;
            const addQty = parseFloat(item.qty) || 0;
            if (addQty <= 0) continue;
            const currentReceived = parseFloat(pr.receivedQuantity) || 0;
            const newReceived = currentReceived + addQty;
            await db.PurchaseRequest.update(
                { receivedQuantity: newReceived },
                { where: { id: pr.id } }
            );
        }

        // 최신 PR 데이터 다시 로드
        const freshPRs = await db.PurchaseRequest.findAll({
            where: { PurchaseOrderId: po.id }
        });

        const summary = freshPRs.map(pr => ({
            prId: pr.id,
            ordered: pr.quantity || 0,
            received: pr.receivedQuantity || 0,
            remaining: Math.max(0, (pr.quantity || 0) - (pr.receivedQuantity || 0))
        }));

        const allConfirmed = freshPRs.every(pr =>
            (pr.receivedQuantity || 0) >= (pr.quantity || 0)
        );

        res.json({ success: true, summary, allConfirmed });
    } catch (e) {
        console.error('Check quantities error:', e);
        res.status(500).json({ error: e.message });
    }
});

// ─── 입고처리 API (최종 확정 — MaterialStock 반영) ─────────────

// POST /api/purchase-orders/:id/receive
// body: { items: [{ prId, quantityReceived, location }] }
router.post('/purchase-orders/:id/receive', async (req, res) => {
    try {
        const { items } = req.body;
        if (!items || items.length === 0)
            return res.status(400).json({ error: '입고할 항목이 없습니다.' });

        const po = await db.PurchaseOrder.findByPk(req.params.id, {
            include: [{
                model: db.PurchaseRequest,
                include: [{ model: db.BM, include: [db.Drawing] }]
            }]
        });
        if (!po) return res.status(404).json({ error: '발주서를 찾을 수 없습니다.' });

        const receipts = [];
        for (const item of items) {
            const pr = po.PurchaseRequests.find(p => p.id === item.prId);
            if (!pr) continue;

            const qty = parseFloat(item.quantityReceived) || 0;
            if (qty <= 0) continue;

            // MaterialReceipt 생성 (PR 연결 포함)
            const receipt = await db.MaterialReceipt.create({
                PurchaseOrderId: po.id,
                PurchaseRequestId: pr.id,
                receiptDate: new Date(),
                quantityReceived: qty,
                location: item.location || '창고 A'
            });
            receipts.push(receipt);

            // PR의 누적 입고량 갱신
            const newReceived = (pr.receivedQuantity || 0) + qty;
            await pr.update({ receivedQuantity: newReceived });

            // MaterialStock 누적
            const bm = pr.BM;
            const [stock] = await db.MaterialStock.findOrCreate({
                where: {
                    materialName: bm?.materialName || 'Unknown',
                    spec: bm?.spec || '',
                    material: bm?.material || ''
                },
                defaults: {
                    materialName: bm?.materialName || 'Unknown',
                    spec: bm?.spec || '',
                    material: bm?.material || '',
                    unit: bm?.unit || 'EA',
                    location: item.location || '창고 A',
                    totalReceived: 0,
                    totalIssued: 0
                }
            });
            await stock.update({ totalReceived: (stock.totalReceived || 0) + qty });
        }

        // ── 전체 입고 완료 판단 ──────────────────────────────────
        // 최신 PR 데이터를 다시 로드해서 receivedQuantity 확인
        const freshPRs = await db.PurchaseRequest.findAll({
            where: { PurchaseOrderId: po.id }
        });
        const allFullyReceived = freshPRs.every(pr =>
            (pr.receivedQuantity || 0) >= (pr.quantity || 0)
        );
        const anyReceived = freshPRs.some(pr => (pr.receivedQuantity || 0) > 0);

        // 전체 입고 → Delivered / 부분 입고 → Ordered 유지
        let newPoStatus = po.status;
        if (allFullyReceived) {
            await po.update({ status: 'Delivered' });
            newPoStatus = 'Delivered';
        }
        // (부분 입고면 Ordered 상태 그대로)

        // 입고 현황 요약 반환
        const summary = freshPRs.map(pr => ({
            prId: pr.id,
            ordered: pr.quantity,
            received: pr.receivedQuantity || 0,
            remaining: Math.max(0, (pr.quantity || 0) - (pr.receivedQuantity || 0))
        }));

        res.json({
            success: true,
            receipts: receipts.length,
            poStatus: newPoStatus,
            allFullyReceived,
            summary
        });
    } catch (e) {
        console.error('Receive error:', e);
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;

