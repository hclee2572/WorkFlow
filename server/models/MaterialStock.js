module.exports = (sequelize, DataTypes) => {
    const MaterialStock = sequelize.define('MaterialStock', {
        materialName: {
            type: DataTypes.STRING,
            allowNull: false
        },
        spec: {
            type: DataTypes.STRING,
            defaultValue: ''
        },
        size: {
            type: DataTypes.STRING,
            defaultValue: ''
        },
        material: {
            type: DataTypes.STRING,
            defaultValue: ''
        },
        unit: {
            type: DataTypes.STRING,
            defaultValue: 'EA'
        },
        totalReceived: {
            type: DataTypes.FLOAT,
            defaultValue: 0
        },
        totalIssued: {
            type: DataTypes.FLOAT,
            defaultValue: 0
        },
        location: {
            type: DataTypes.STRING,
            defaultValue: '창고 A'
        }
    });

    return MaterialStock;
};
