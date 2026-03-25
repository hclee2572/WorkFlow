const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false,
});

const db = {};

db.Sequelize = Sequelize;
db.sequelize = sequelize;

const Site = require('./Site')(sequelize, Sequelize);
const Project = require('./Project')(sequelize, Sequelize);
const Drawing = require('./Drawing')(sequelize, Sequelize);
const BM = require('./BM')(sequelize, Sequelize);
const MasterPlan = require('./MasterPlan')(sequelize, Sequelize);
const PurchaseRequest = require('./PurchaseRequest')(sequelize, Sequelize);
const PurchaseOrder = require('./PurchaseOrder')(sequelize, Sequelize);
const MaterialReceipt = require('./MaterialReceipt')(sequelize, Sequelize);
const MaterialStock = require('./MaterialStock')(sequelize, Sequelize);
const MaterialIssue = require('./MaterialIssue')(sequelize, Sequelize);
const WorkOrder = require('./WorkOrder')(sequelize, Sequelize);
const QualityCheck = require('./QualityCheck')(sequelize, Sequelize);
const Delivery = require('./Delivery')(sequelize, Sequelize);
const Vendor = require('./Vendor')(sequelize, Sequelize);

// Site → Project
Site.hasMany(Project);
Project.belongsTo(Site);

// Project → Drawing
Project.hasMany(Drawing);
Drawing.belongsTo(Project);

Project.hasMany(MasterPlan);
MasterPlan.belongsTo(Project);

Drawing.hasMany(BM);
BM.belongsTo(Drawing);

// BM is the source for Purchase Requests
BM.hasMany(PurchaseRequest);
PurchaseRequest.belongsTo(BM);

// Purchase Requests are grouped into Purchase Orders
PurchaseOrder.hasMany(PurchaseRequest);
PurchaseRequest.belongsTo(PurchaseOrder);

// Receipt is linked to Purchase Order
PurchaseOrder.hasMany(MaterialReceipt);
MaterialReceipt.belongsTo(PurchaseOrder);

// Vendor → PurchaseOrder
Vendor.hasMany(PurchaseOrder);
PurchaseOrder.belongsTo(Vendor);

// MaterialStock tracks inventory; MaterialIssue records outgoing stock
MaterialStock.hasMany(MaterialIssue);
MaterialIssue.belongsTo(MaterialStock);

// MasterPlan tasks drive Work Orders
MasterPlan.hasMany(WorkOrder);
WorkOrder.belongsTo(MasterPlan);

// Quality Checks are for Work Orders
WorkOrder.hasOne(QualityCheck);
QualityCheck.belongsTo(WorkOrder);

db.Site = Site;
db.Project = Project;
db.Drawing = Drawing;
db.BM = BM;
db.MasterPlan = MasterPlan;
db.PurchaseRequest = PurchaseRequest;
db.PurchaseOrder = PurchaseOrder;
db.MaterialReceipt = MaterialReceipt;
db.MaterialStock = MaterialStock;
db.MaterialIssue = MaterialIssue;
db.WorkOrder = WorkOrder;
db.QualityCheck = QualityCheck;
db.Delivery = Delivery;
db.Vendor = Vendor;

module.exports = db;
