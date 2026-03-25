module.exports = (sequelize, DataTypes) => {
    const BM = sequelize.define('BM', {
        materialName: {
            type: DataTypes.STRING,
            allowNull: false
        },
        spec: {
            type: DataTypes.STRING
        },
        size: {
            type: DataTypes.STRING
        },
        material: {
            type: DataTypes.STRING
        },
        quantity: {
            type: DataTypes.FLOAT,
            allowNull: false
        },
        unit: {
            type: DataTypes.STRING,
            defaultValue: 'EA'
        }
    });

    return BM;
};
