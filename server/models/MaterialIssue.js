module.exports = (sequelize, DataTypes) => {
    const MaterialIssue = sequelize.define('MaterialIssue', {
        issuedTo: {
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue: '공사팀'
        },
        quantity: {
            type: DataTypes.FLOAT,
            allowNull: false
        },
        purpose: {
            type: DataTypes.STRING,
            defaultValue: ''
        },
        issueDate: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        }
    });

    return MaterialIssue;
};
