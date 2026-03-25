module.exports = (sequelize, DataTypes) => {
    const PurchaseOrder = sequelize.define('PurchaseOrder', {
        vendorName: {
            type: DataTypes.STRING,
            allowNull: false
        },
        orderDate: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        deliveryDate: {
            type: DataTypes.DATEONLY
        },
        deliveryLocation: {
            type: DataTypes.STRING
        },
        status: {
            type: DataTypes.ENUM('QuoteRequested', 'Ordered', 'Shipped', 'Delivered', 'Cancelled'),
            defaultValue: 'Ordered'
        }
    });

    return PurchaseOrder;
};
