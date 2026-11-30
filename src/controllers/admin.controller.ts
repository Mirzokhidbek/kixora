import { adminAuthController } from "./admin/auth.admin.controller";
import { adminCatalogController } from "./admin/catalog.admin.controller";
import { adminInsightsController } from "./admin/insights.admin.controller";
import { adminMembersController } from "./admin/members.admin.controller";
import { adminOrdersController } from "./admin/orders.admin.controller";

/** Admin panel controller barrel composed from focused domain sub-controllers */
const adminController = {
  ...adminAuthController,
  ...adminCatalogController,
  ...adminOrdersController,
  ...adminMembersController,
  ...adminInsightsController,
};

export default adminController;
