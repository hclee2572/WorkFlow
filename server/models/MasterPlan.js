module.exports = (sequelize, DataTypes) => {
    const MasterPlan = sequelize.define('MasterPlan', {
        taskName: {
            type: DataTypes.STRING,
            allowNull: false
        },
        startDate: {
            type: DataTypes.DATEONLY
        },
        endDate: {
            type: DataTypes.DATEONLY
        },
        status: {
            type: DataTypes.ENUM('Scheduled', 'In Progress', 'Completed', 'Delayed'),
            defaultValue: 'Scheduled'
        }
    });

    return MasterPlan;
};
