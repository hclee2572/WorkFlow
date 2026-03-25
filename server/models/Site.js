module.exports = (sequelize, DataTypes) => {
    const Site = sequelize.define('Site', {
        name: {
            type: DataTypes.STRING,
            allowNull: false   // 예: 삼성전자 고덕, 용인Y
        },
        location: {
            type: DataTypes.STRING  // 주소/지역 메모
        },
        description: {
            type: DataTypes.TEXT
        }
    });

    return Site;
};
