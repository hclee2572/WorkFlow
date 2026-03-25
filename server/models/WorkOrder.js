module.exports = (sequelize, DataTypes) => {
    const WorkOrder = sequelize.define('WorkOrder', {
        instruction: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        teamName: {
            type: DataTypes.STRING
        },
        status: {
            type: DataTypes.ENUM('Assigned', 'In Progress', 'Completed', 'InspectReady'),
            defaultValue: 'Assigned'
        }
    });

    return WorkOrder;
};
