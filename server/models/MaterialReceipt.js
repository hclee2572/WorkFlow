module.exports = (sequelize, DataTypes) => {
    const MaterialReceipt = sequelize.define('MaterialReceipt', {
        receiptDate: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        quantityReceived: {
            type: DataTypes.FLOAT,
            allowNull: false
        },
        location: {
            type: DataTypes.STRING,
            defaultValue: '창고 A'
        },
        PurchaseRequestId: {
            type: DataTypes.INTEGER,
            allowNull: true  // PR별 추적용
        }
    });

    return MaterialReceipt;
};
