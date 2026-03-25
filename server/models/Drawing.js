module.exports = (sequelize, DataTypes) => {
    const Drawing = sequelize.define('Drawing', {
        drawingNumber: {
            type: DataTypes.STRING,
            allowNull: false
        },
        title: {
            type: DataTypes.STRING
        },
        revision: {
            type: DataTypes.STRING,
            defaultValue: '0'
        },
        fileUrl: {
            type: DataTypes.STRING
        },
        fileName: {
            type: DataTypes.STRING // 원본 CAD 파일명
        }
    });

    return Drawing;
};
