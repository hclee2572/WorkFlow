module.exports = (sequelize, DataTypes) => {
    const Delivery = sequelize.define('Delivery', {
        deliveryNumber: {
            // 납품번호 (예: DN-2026-001)
            type: DataTypes.STRING,
            allowNull: false
        },
        recipient: {
            // 수령인 (현장 담당자)
            type: DataTypes.STRING,
            allowNull: false
        },
        deliverySite: {
            // 납품 현장
            type: DataTypes.STRING,
            defaultValue: ''
        },
        deliveryDate: {
            type: DataTypes.DATEONLY,
            allowNull: false
        },
        status: {
            type: DataTypes.ENUM('Scheduled', 'InTransit', 'Delivered', 'Cancelled'),
            defaultValue: 'Scheduled'
        },
        notes: {
            type: DataTypes.TEXT,
            defaultValue: ''
        },
        items: {
            // JSON: [{ materialName, spec, quantity, unit }]
            type: DataTypes.TEXT,
            defaultValue: '[]'
        }
    });

    return Delivery;
};
