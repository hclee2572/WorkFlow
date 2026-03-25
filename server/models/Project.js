module.exports = (sequelize, DataTypes) => {
    const Project = sequelize.define('Project', {
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        startDate: {
            type: DataTypes.DATEONLY
        },
        endDate: { // Estimated completion
            type: DataTypes.DATEONLY
        },
        status: {
            type: DataTypes.ENUM('Planning', 'Active', 'Completed', 'OnHold'),
            defaultValue: 'Planning'
        },
        SiteId: {
            type: DataTypes.INTEGER,
            allowNull: true
        }
    });

    return Project;
};
