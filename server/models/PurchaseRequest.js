module.exports = (sequelize, DataTypes) => {
    const PurchaseRequest = sequelize.define('PurchaseRequest', {
        quantity: {
            type: DataTypes.FLOAT,
            allowNull: false
        },
        requestDate: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        status: {
            type: DataTypes.ENUM('Pending', 'Approved', 'Ordered', 'Rejected', 'Cancelled'),
            defaultValue: 'Pending'
        },
        receivedQuantity: {
            type: DataTypes.FLOAT,
            defaultValue: 0
        },
        deliveryDate: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        deliveryLocation: {
            type: DataTypes.STRING,
            allowNull: true
        },
        isUrgent: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        }
    });

    return PurchaseRequest;
};
