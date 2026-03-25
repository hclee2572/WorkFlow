module.exports = (sequelize, DataTypes) => {
    const Vendor = sequelize.define('Vendor', {
        companyName:   { type: DataTypes.STRING, allowNull: false },
        businessNumber:{ type: DataTypes.STRING },
        ceoName:       { type: DataTypes.STRING },
        phone:         { type: DataTypes.STRING },
        fax:           { type: DataTypes.STRING },
        contactName:   { type: DataTypes.STRING },
        contactPhone:  { type: DataTypes.STRING },
        email:         { type: DataTypes.STRING },
        mainItems:     { type: DataTypes.TEXT },
        address:       { type: DataTypes.STRING },
        companyType:   { type: DataTypes.STRING, defaultValue: '거래처' }, // '거래처' | '내부'
    });
    return Vendor;
};
