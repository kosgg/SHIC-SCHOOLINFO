(function () {
  "use strict";

  const info = window.SEOHYUN_INFO;
  const rootNode = {
    id: "home",
    depth: 0,
    number: "00",
    title: "서현고",
    summary: "서현고 학생을 위한 정보 지도입니다.",
    overview: "학교정보와 그 아래 교내 시설, 학사 일정, 동아리·학생 참여 정보를 한곳에서 찾아볼 수 있도록 구성한 지도입니다. 주제를 선택해 준비 중인 안내와 콘텐츠 편집 위치를 확인해 보세요."
  };
  const branchesLayer = document.getElementById("branches-layer");
  const mobileList = document.getElementById("mobile-map-list");
  const mapScrollContent = document.getElementById("map-scroll-content");
  const mapStage = document.getElementById("map-stage");
  const mapViewport = document.getElementById("map-viewport");
  const mapZoomOut = document.getElementById("map-zoom-out");
  const mapZoomIn = document.getElementById("map-zoom-in");
  const mapZoomReset = document.getElementById("map-zoom-reset");
  const mapZoomLevel = document.getElementById("map-zoom-level");
  const linesSvg = document.getElementById("tree-lines");
  const searchInput = document.getElementById("site-search");
  const searchResults = document.getElementById("search-results");
  const themeButton = document.getElementById("theme-toggle");
  const themeLabel = document.getElementById("theme-label");
  const themeIcon = document.getElementById("theme-icon");
  const detailCard = document.getElementById("detail-card");
  const detailClose = document.getElementById("detail-close");
  const explorerLayout = document.querySelector(".explorer-layout");
  const supabaseConfig = window.SEOHYUN_SUPABASE_CONFIG || {};
  const loginButton = document.getElementById("login-button");
  const logoutButton = document.getElementById("logout-button");
  const authUserLabel = document.getElementById("auth-user");
  const articleList = document.getElementById("article-list");
  const articleCount = document.getElementById("article-count");
  const writerTools = document.getElementById("writer-tools");
  const newArticleButton = document.getElementById("new-article-button");
  const newChildNodeButton = document.getElementById("new-child-node-button");
  const articleForm = document.getElementById("article-form");
  const deleteChildNodeButton = document.getElementById("delete-child-node-button");
  const articleDestinationInput = document.getElementById("article-destination");
  const articleDestinationNote = document.getElementById("article-destination-note");
  const articleSaveButton = document.getElementById("save-article-button");
  const articleDestinationButtons = Array.from(articleForm.querySelectorAll("[data-article-destination]"));
  const childNodeForm = document.getElementById("child-node-form");
  const childNodeParentLabel = document.getElementById("child-node-parent-label");
  const reviewWriteTemplate = document.getElementById("review-write-template");
  const appToast = document.getElementById("app-toast");
  const nodeIndex = new Map([[rootNode.id, rootNode]]);
  const nodeChildren = new Map();
  const collapsedBranches = new Set();
  const collapsedLeaves = new Set();
  const knownBranchNodeIds = new Set();
  const pendingClicks = new Map();
  let selectedId = rootNode.id;
  let supabaseClient = null;
  let currentUser = null;
  let isGoogleUser = false;
  let isWriter = false;
  let currentArticles = [];
  let editingArticleId = null;
  let articleLoadToken = 0;
  let reviewGraphLoadToken = 0;
  let myReviewLoadToken = 0;
  let currentStudentReviews = [];
  let myReviewMessage = "";
  const reviewPageState = new Map();
  let editingReviewId = null;
  let lastInformationNodeId = "school";
  const reviewRootId = "student-reviews";
  const reviewBrowseId = "student-reviews-browse";
  let customMapNodes = [];
  let customNodeLoadToken = 0;
  let childNodeParentId = null;
  let toastTimer = null;
  let mapZoom = window.matchMedia("(max-width: 740px) and (orientation: portrait)").matches ? 0.6 : 1;
  let mapBaseWidth = 760;
  let mapBaseHeight = 1000;
  let mapZoomOffsetX = 0;
  let mapZoomOffsetY = 0;
  let mapContentMarginLeft = 0;
  let mapPanOffsetX = 0;
  let mapPanOffsetY = 0;
  let mapPan = null;
  let mapInitialPositioned = false;
  let suppressedDragClick = null;
  let suppressedDragClickTimer = null;

  function addClubLogo(button, node, className, nodeScale) {
    if (!node.logoUrl) return;
    button.classList.add("has-club-logo");
    button.style.setProperty("--club-logo-size", Math.round(34 * nodeScale) + "px");
    button.style.setProperty("--club-logo-inset", Math.round(29 * nodeScale) + "px");
    const logo = document.createElement("img");
    logo.className = className;
    logo.src = node.logoUrl;
    logo.alt = "";
    logo.setAttribute("aria-hidden", "true");
    logo.loading = "lazy";
    button.appendChild(logo);
  }

  function makeNodeButton(node, className, smallLabel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className + " map-node";
    button.dataset.nodeId = node.id;
    button.dataset.nodeDepth = String(node.depth || 1);
    const nodeScale = Math.max(0.8, 1 - Math.max(0, (node.depth || 1) - 1) * 0.08);
    button.style.setProperty("--node-width", (184 * nodeScale) + "px");
    button.style.setProperty("--node-height", (93 * nodeScale) + "px");
    button.style.setProperty("--node-copy-width", (150 * nodeScale) + "px");
    button.setAttribute("aria-label", node.title + " 정보 열기");

    const nodeShape = document.createElement("img");
    nodeShape.className = "node-shape-art";
    nodeShape.alt = "";
    nodeShape.setAttribute("aria-hidden", "true");
    nodeShape.src = node.reviewType === "root"
      ? "assets/source-elements/review-node-shape-options/02-memo-card.png"
      : (node.kind === "category" && node.parentId === "home"
        ? "assets/source-elements/web/crown-node.png"
        : "assets/source-elements/web/oval-node.png");
    button.appendChild(nodeShape);
    if (className === "topic-node") addClubLogo(button, node, "club-node-logo", nodeScale);

    if (smallLabel) {
      const mark = document.createElement("span");
      mark.className = "node-mark";
      mark.textContent = smallLabel;
      mark.setAttribute("aria-hidden", "true");
      button.appendChild(mark);
    }

    const copy = document.createElement("span");
    copy.className = "node-copy";
    const title = document.createElement("span");
    title.className = "node-title";
    title.textContent = node.title;
    copy.appendChild(title);
    const captionText = node.subtitle || node.summary || "";
    if (captionText) {
      const caption = document.createElement("span");
      caption.className = "node-caption";
      caption.textContent = captionText;
      copy.appendChild(caption);
    }
    button.appendChild(copy);
    const childCount = getNodeChildren(node).length;
    if (childCount) {
      const count = document.createElement("span");
      count.className = "node-child-count";
      count.textContent = "+" + childCount;
      count.setAttribute("aria-hidden", "true");
      button.appendChild(count);
      button.classList.add("has-node-children");
    }
    return button;
  }

  function placeNode(element, coordinates) {
    element.style.left = coordinates[0] + "px";
    element.style.top = coordinates[1] + "px";
  }

  function syncMapZoomLayout() {
    const scaledWidth = mapBaseWidth * mapZoom;
    const scaledHeight = mapBaseHeight * mapZoom;
    const layoutWidth = Math.max(mapBaseWidth, scaledWidth);
    const layoutHeight = Math.max(mapBaseHeight, scaledHeight);
    mapZoomOffsetX = (layoutWidth - scaledWidth) / 2;
    mapZoomOffsetY = (layoutHeight - scaledHeight) / 2;
    mapScrollContent.style.width = layoutWidth + "px";
    mapScrollContent.style.height = layoutHeight + "px";
    mapContentMarginLeft = Math.max(0, (mapViewport.clientWidth - layoutWidth) / 2);
    mapScrollContent.style.marginLeft = mapContentMarginLeft + "px";
    mapScrollContent.style.marginRight = mapContentMarginLeft + "px";
    mapStage.style.transform = "translate(" + (mapZoomOffsetX + mapPanOffsetX) + "px, " + (mapZoomOffsetY + mapPanOffsetY) + "px) scale(" + mapZoom + ")";
    mapZoomLevel.textContent = Math.round(mapZoom * 100) + "%";
  }

  function setMapZoom(nextZoom, clientX, clientY) {
    const previousZoom = mapZoom;
    const clampedZoom = Math.min(2.25, Math.max(0.6, nextZoom));
    if (clampedZoom === previousZoom) return;

    const viewportBounds = mapViewport.getBoundingClientRect();
    const anchorX = clientX == null ? mapViewport.clientWidth / 2 : clientX - viewportBounds.left;
    const anchorY = clientY == null ? mapViewport.clientHeight / 2 : clientY - viewportBounds.top;
    const previousOffsetX = mapContentMarginLeft + mapZoomOffsetX + mapPanOffsetX;
    const previousOffsetY = mapZoomOffsetY + mapPanOffsetY;
    const previousScrollLeft = mapViewport.scrollLeft;
    const previousScrollTop = mapViewport.scrollTop;
    const scaleRatio = clampedZoom / previousZoom;

    mapZoom = clampedZoom;
    syncMapZoomLayout();

    const nextOffsetX = mapContentMarginLeft + mapZoomOffsetX + mapPanOffsetX;
    const nextOffsetY = mapZoomOffsetY + mapPanOffsetY;
    mapViewport.scrollLeft = (previousScrollLeft + anchorX - previousOffsetX) * scaleRatio + nextOffsetX - anchorX;
    mapViewport.scrollTop = (previousScrollTop + anchorY - previousOffsetY) * scaleRatio + nextOffsetY - anchorY;
  }

  function addNodeToTree(node, parentId, kind) {
    if (!nodeIndex.has(parentId)) return false;
    node.kind = kind;
    node.parentId = parentId;
    const parent = nodeIndex.get(parentId);
    node.depth = (parent.depth || 0) + 1;
    if (node.branchAngle == null) node.branchAngle = parent.branchAngle == null ? -Math.PI / 2 : parent.branchAngle;
    nodeIndex.set(node.id, node);
    if (!nodeChildren.has(node.id)) nodeChildren.set(node.id, []);
    if (!nodeChildren.has(parentId)) nodeChildren.set(parentId, []);
    nodeChildren.get(parentId).push(node);
    return true;
  }

  function buildNodeTree() {
    nodeIndex.clear();
    nodeChildren.clear();
    nodeIndex.set(rootNode.id, rootNode);
    nodeChildren.set(rootNode.id, []);
    const categoryAngles = { school: -Math.PI / 2, calendar: Math.PI * 0.75, activities: Math.PI * 0.25 };
    info.categories.forEach(function (category) {
      category.topLevelParentId = category.id;
      category.branchAngle = categoryAngles[category.id] == null ? -Math.PI / 2 : categoryAngles[category.id];
      addNodeToTree(category, rootNode.id, "category");
      category.topics.forEach(function (topic, index) {
        topic.number = category.number + "." + String(index + 1).padStart(2, "0");
        topic.topLevelParentId = category.id;
        topic.parentTitle = category.title;
        addNodeToTree(topic, category.id, "topic");
      });
      (category.subcategories || []).forEach(function (subcategory) {
        subcategory.topLevelParentId = category.id;
        addNodeToTree(subcategory, category.id, "category");
        subcategory.topics.forEach(function (topic, index) {
          topic.number = subcategory.number + "." + String(index + 1).padStart(2, "0");
          topic.topLevelParentId = category.id;
          topic.parentTitle = subcategory.title;
          addNodeToTree(topic, subcategory.id, "topic");
        });
      });
    });

    const reviewCategory = {
      id: reviewRootId,
      number: "04",
      title: "학생 후기",
      subtitle: "학생들의 경험과 팁",
      summary: "학생들이 남긴 짧은 후기를 둘러보고 나눠요.",
      overview: "후기 둘러보기에서 공개된 후기를 확인하고, 참여 방법도 함께 살펴볼 수 있어요.",
      branchAngle: 0,
      branchDistance: 680,
      reviewType: "root"
    };
    addNodeToTree(reviewCategory, rootNode.id, "category");
    reviewCategory.topLevelParentId = reviewCategory.id;
    [
      {
        id: reviewBrowseId,
        title: "후기 둘러보기",
        summary: "공개된 최근 후기와 작성 폼을 한곳에서 확인해요.",
        reviewType: "browse",
        topLevelParentId: reviewCategory.id,
        parentTitle: reviewCategory.title,
        branchAngle: 0
      },
      {
        id: "join-activities",
        title: "참여 방법",
        summary: "관심 있는 활동에 참여하고 경험을 나누는 방법을 안내해요.",
        guidance: "동아리·행사 등 참여하려는 활동의 신청 기간과 경로는 해당 공지에서 확인해 주세요. 참여 후기는 ‘후기 둘러보기’에서 읽고, 짧은 후기로 경험을 나눌 수 있어요.",
        topLevelParentId: reviewCategory.id,
        parentTitle: reviewCategory.title,
        branchAngle: 0
      }
    ].forEach(function (node) {
      addNodeToTree(node, reviewCategory.id, "topic");
    });

    const pending = customMapNodes.slice();
    let added = true;
    while (pending.length && added) {
      added = false;
      for (let index = pending.length - 1; index >= 0; index -= 1) {
        const row = pending[index];
        if (!nodeIndex.has(row.parent_node_id)) continue;
        const node = {
          id: String(row.id),
          title: row.title,
          number: "＋",
          summary: row.summary,
          guidance: row.guidance || "",
          sourceUrl: row.source_url || "",
          updatedAt: row.created_at ? formatArticleDate(row.created_at) : "",
          authorId: row.author_id,
          custom: true
        };
        const parent = nodeIndex.get(row.parent_node_id);
        node.topLevelParentId = parent.topLevelParentId || (parent.id !== "home" ? parent.id : "");
        node.parentTitle = parent.title;
        addNodeToTree(node, row.parent_node_id, "topic");
        pending.splice(index, 1);
        added = true;
      }
    }

  }

  function getNodeChildren(nodeOrId) {
    const id = typeof nodeOrId === "string" ? nodeOrId : nodeOrId && nodeOrId.id;
    return nodeChildren.get(id) || [];
  }

  function getNodePath(node) {
    const path = [];
    let current = node;
    while (current && current.id !== "home") {
      path.unshift(current);
      current = nodeIndex.get(current.parentId);
    }
    return path;
  }

  function updateGraphLayout() {
    const previousRootOffsetX = mapContentMarginLeft + mapZoomOffsetX + mapPanOffsetX + mapBaseWidth * mapZoom / 2;
    const previousRootOffsetY = mapZoomOffsetY + mapPanOffsetY + mapBaseHeight * mapZoom / 2;
    const positions = new Map([["home", [0, 0]]]);
    const dimensions = new Map();
    const getDimensions = function (node) {
      if (dimensions.has(node.id)) return dimensions.get(node.id);
      const button = node.id === "home"
        ? mapStage.querySelector('[data-node-id="home"]')
        : branchesLayer.querySelector('[data-node-id="' + node.id + '"]');
      const nodeScale = Math.max(0.8, 1 - Math.max(0, (node.depth || 1) - 1) * 0.08);
      const size = {
        width: button && button.offsetWidth ? button.offsetWidth : 184 * nodeScale,
        height: button && button.offsetHeight ? button.offsetHeight : 93 * nodeScale
      };
      dimensions.set(node.id, size);
      return size;
    };
    const setChildrenAlongBranch = function (parent) {
      const children = getNodeChildren(parent);
      if (!children.length) return;
      const parentPoint = positions.get(parent.id);
      const defaultDistance = parent.id === "home"
        ? 295
        : (parent.kind === "category" ? 255 : 225);
      const siblingGap = parent.childGap || 220;
      const branchAngle = parent.id === "home"
        ? null
        : (parent.childBranchAngle == null
          ? (parent.branchAngle == null ? -Math.PI / 2 : parent.branchAngle)
          : parent.childBranchAngle);
      let siblingOffsets = children.map(function (_child, index) {
        return parent.id === "home" ? 0 : (index - (children.length - 1) / 2) * siblingGap;
      });

      if (parent.id === "activities" && children.length > 1 && children.some(function (child) { return getNodeChildren(child).length > 0; })) {
        const siblingDirection = parent.siblingOrder === "forward" ? -1 : 1;
        const normalX = -Math.sin(branchAngle) * siblingDirection;
        const normalY = Math.cos(branchAngle) * siblingDirection;
        const projectedHalfSize = function (node) {
          const size = getDimensions(node);
          return (Math.abs(normalX) * size.width + Math.abs(normalY) * size.height) / 2;
        };
        const groupHalfSizes = children.map(function (child) {
          const nested = getNodeChildren(child);
          if (!nested.length) return projectedHalfSize(child);
          const nestedGap = child.childGap || 220;
          const nestedColumns = child.childLayout === "grid"
            ? Math.max(1, Math.min(nested.length, child.childColumns || 3))
            : nested.length;
          const nestedHalfSize = ((nestedColumns - 1) * nestedGap) / 2 + Math.max.apply(null, nested.map(projectedHalfSize));
          return Math.max(projectedHalfSize(child), nestedHalfSize);
        });
        const groupGap = 72;
        const rawOffsets = [0];
        for (let index = 1; index < children.length; index += 1) {
          rawOffsets[index] = rawOffsets[index - 1] + groupHalfSizes[index - 1] + groupHalfSizes[index] + groupGap;
        }
        const groupCenter = (rawOffsets[0] + rawOffsets[rawOffsets.length - 1]) / 2;
        siblingOffsets = rawOffsets.map(function (offset) { return offset - groupCenter; });
      }

      if (parent.childLayout === "grid" && parent.id !== "home") {
        const columns = Math.max(1, Math.min(children.length, parent.childColumns || 3));
        const rowGap = parent.childRowGap || defaultDistance;
        const angle = branchAngle;
        const directionX = Math.cos(angle);
        const directionY = Math.sin(angle);
        const siblingDirection = parent.siblingOrder === "forward" ? -1 : 1;
        const normalX = -directionY * siblingDirection;
        const normalY = directionX * siblingDirection;
        children.forEach(function (child, index) {
          const row = Math.floor(index / columns);
          const rowStart = row * columns;
          const rowLength = Math.min(columns, children.length - rowStart);
          const column = index - rowStart;
          const siblingOffset = (column - (rowLength - 1) / 2) * siblingGap;
          const distance = defaultDistance + row * rowGap;
          child.branchAngle = angle;
          positions.set(child.id, [
            parentPoint[0] + directionX * distance + normalX * siblingOffset,
            parentPoint[1] + directionY * distance + normalY * siblingOffset
          ]);
          setChildrenAlongBranch(child);
        });
        return;
      }

      children.forEach(function (child, index) {
        const distance = parent.id === "home"
          ? (child.branchDistance || defaultDistance)
          : defaultDistance;
        const angle = parent.id === "home"
          ? (child.branchAngle == null ? -Math.PI / 2 : child.branchAngle)
          : branchAngle;
        const directionX = Math.cos(angle);
        const directionY = Math.sin(angle);
        const siblingDirection = parent.siblingOrder === "forward" ? -1 : 1;
        const normalX = -directionY * siblingDirection;
        const normalY = directionX * siblingDirection;
        child.branchAngle = angle;
        const siblingOffset = siblingOffsets[index];
        positions.set(child.id, [
          parentPoint[0] + directionX * distance + normalX * siblingOffset,
          parentPoint[1] + directionY * distance + normalY * siblingOffset
        ]);
        setChildrenAlongBranch(child);
      });
    };
    setChildrenAlongBranch(rootNode);

    let extentX = 77;
    let extentY = 77;
    positions.forEach(function (point, id) {
      const node = nodeIndex.get(id);
      const size = getDimensions(node);
      extentX = Math.max(extentX, Math.abs(point[0]) + size.width / 2);
      extentY = Math.max(extentY, Math.abs(point[1]) + size.height / 2);
    });
    const padding = 180;
    mapBaseWidth = Math.max(1200, mapViewport.clientWidth, Math.ceil((extentX + padding) * 2));
    mapBaseHeight = Math.max(1000, mapViewport.clientHeight, Math.ceil((extentY + padding) * 2));
    mapStage.style.width = mapBaseWidth + "px";
    mapStage.style.minWidth = mapBaseWidth + "px";
    mapStage.style.height = mapBaseHeight + "px";
    syncMapZoomLayout();

    const centerX = mapBaseWidth / 2;
    const centerY = mapBaseHeight / 2;
    if (mapInitialPositioned) {
      const nextRootOffsetX = mapContentMarginLeft + mapZoomOffsetX + mapPanOffsetX + centerX * mapZoom;
      const nextRootOffsetY = mapZoomOffsetY + mapPanOffsetY + centerY * mapZoom;
      mapViewport.scrollLeft += nextRootOffsetX - previousRootOffsetX;
      mapViewport.scrollTop += nextRootOffsetY - previousRootOffsetY;
    }
    positions.forEach(function (point, id) {
      const element = id === "home"
        ? mapStage.querySelector('[data-node-id="home"]')
        : branchesLayer.querySelector('[data-node-id="' + id + '"]');
      if (element) placeNode(element, [centerX + point[0], centerY + point[1]]);
    });

    if (!mapInitialPositioned && mapViewport.clientWidth && mapViewport.clientHeight) {
      mapInitialPositioned = true;
      requestAnimationFrame(function () {
        mapViewport.scrollLeft = Math.max(0, mapContentMarginLeft + mapZoomOffsetX + centerX * mapZoom - mapViewport.clientWidth / 2);
        mapViewport.scrollTop = Math.max(0, mapZoomOffsetY + centerY * mapZoom - mapViewport.clientHeight / 2);
        drawConnections();
      });
    }
  }

  function renderTree() {
    buildNodeTree();
    nodeIndex.forEach(function (node) {
      if (node.id !== "home" && getNodeChildren(node).length && !knownBranchNodeIds.has(node.id)) {
        collapsedBranches.add(node.id);
      }
    });
    nodeIndex.forEach(function (node) {
      if (node.id !== "home" && getNodeChildren(node).length) knownBranchNodeIds.add(node.id);
    });
    branchesLayer.replaceChildren();
    mobileList.replaceChildren();

    const mobileHome = document.createElement("button");
    mobileHome.type = "button";
    mobileHome.className = "mobile-home-node map-node";
    mobileHome.dataset.nodeId = "home";
    const mobileHomeMark = document.createElement("img");
    mobileHomeMark.className = "mobile-home-mark";
    mobileHomeMark.src = "assets/source-elements/web/wiki-diamond.png";
    mobileHomeMark.alt = "";
    const mobileHomeCopy = document.createElement("span");
    mobileHomeCopy.className = "mobile-home-copy";
    const mobileHomeTitle = document.createElement("strong");
    mobileHomeTitle.textContent = "서현고";
    const mobileHomeCaption = document.createElement("span");
    mobileHomeCaption.textContent = "정보의 중심";
    mobileHomeCopy.append(mobileHomeTitle, mobileHomeCaption);
    const mobileHomeArrow = document.createElement("span");
    mobileHomeArrow.className = "mobile-home-arrow";
    mobileHomeArrow.textContent = "↗";
    mobileHome.append(mobileHomeMark, mobileHomeCopy, mobileHomeArrow);
    mobileList.appendChild(mobileHome);

    function renderDesktopNode(node) {
      const className = node.kind === "category"
        ? (node.parentId === "home" ? "category-node" : "category-node subcategory-node")
        : "topic-node";
      const button = makeNodeButton(node, className, node.kind === "category" ? node.number : "");
      button.dataset.categoryId = node.topLevelParentId || node.id;
      branchesLayer.appendChild(button);
      getNodeChildren(node).forEach(renderDesktopNode);
    }
    getNodeChildren("home").forEach(renderDesktopNode);
    getNodeChildren("home").forEach(function (category) {
      renderMobileCategory(category, false, mobileList);
    });

    updateGraphLayout();
    requestAnimationFrame(drawConnections);
  }

  function renderMobileNode(node, parentContainer) {
    if (node.kind === "category") {
      renderMobileCategory(node, false, parentContainer);
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-topic-node map-node";
    button.dataset.nodeId = node.id;
    button.dataset.nodeDepth = String(node.depth || 1);
    const nodeScale = Math.max(0.8, 1 - Math.max(0, (node.depth || 1) - 1) * 0.08);
    button.style.setProperty("--node-width", (184 * nodeScale) + "px");
    button.style.setProperty("--node-height", (93 * nodeScale) + "px");
    button.style.setProperty("--node-copy-width", (150 * nodeScale) + "px");
    const nodeShape = document.createElement("img");
    nodeShape.className = "node-shape-art";
    nodeShape.src = "assets/source-elements/web/oval-node.png";
    nodeShape.alt = "";
    nodeShape.setAttribute("aria-hidden", "true");
    const title = document.createElement("span");
    title.textContent = node.title;
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    button.append(nodeShape, title);
    const childCount = getNodeChildren(node).length;
    if (childCount) {
      const count = document.createElement("span");
      count.className = "mobile-child-count";
      count.textContent = "+" + childCount;
      button.appendChild(count);
    }
    button.appendChild(arrow);
    parentContainer.appendChild(button);
    const children = getNodeChildren(node);
    if (children.length) {
      const childList = document.createElement("div");
      childList.className = "mobile-topic-list mobile-nested-topic-list";
      childList.dataset.parentNodeId = node.id;
      children.forEach(function (child) { renderMobileNode(child, childList); });
      parentContainer.appendChild(childList);
    }
  }

  function renderMobileCategory(category, expanded, parentContainer) {
    const details = document.createElement("details");
    details.className = "mobile-category" + (category.parentId === "home" ? " mobile-top-level" : "");
    details.dataset.categoryId = category.id;
    if (expanded) details.open = true;
    details.addEventListener("toggle", function () {
      if (!getNodeChildren(category).length) return;
      if (details.open) collapsedBranches.delete(category.id);
      else collapsedBranches.add(category.id);
      applyCollapseState();
    });
    const summary = document.createElement("summary");
    const number = document.createElement("span");
    number.className = "mobile-category-number";
    number.textContent = category.number || "＋";
    const categoryCopy = document.createElement("span");
    categoryCopy.className = "mobile-category-copy";
    const title = document.createElement("strong");
    title.textContent = category.title;
    const subtitle = document.createElement("span");
    subtitle.textContent = category.subtitle || category.summary;
    categoryCopy.append(title, subtitle);
    const childCount = document.createElement("span");
    childCount.className = "mobile-child-count";
    childCount.textContent = "+" + getNodeChildren(category).length;
    const chevron = document.createElement("span");
    chevron.className = "mobile-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "⌄";
    summary.append(number, categoryCopy, childCount, chevron);
    details.appendChild(summary);
    const overviewClass = "mobile-category-overview" + (category.parentId === "home" ? " top-level-node" : "");
    details.appendChild(makeNodeButton(category, overviewClass));

    const topicList = document.createElement("div");
    topicList.className = "mobile-topic-list";
    topicList.dataset.parentNodeId = category.id;
    getNodeChildren(category).forEach(function (node) { renderMobileNode(node, topicList); });
    details.appendChild(topicList);
    parentContainer.appendChild(details);
    return details;
  }

  function nodeCenter(element, stageBounds) {
    const rect = element.getBoundingClientRect();
    return {
      x: (rect.left + rect.width / 2 - stageBounds.left) / mapZoom,
      y: (rect.top + rect.height / 2 - stageBounds.top) / mapZoom,
      width: rect.width / mapZoom,
      height: rect.height / mapZoom,
      shape: element.classList.contains("root-node") ? "diamond" : "ellipse"
    };
  }

  function edgePoint(node, dx, dy) {
    const halfWidth = node.width / 2;
    const halfHeight = node.height / 2;
    const scale = node.shape === "diamond"
      ? 1 / (Math.abs(dx) / halfWidth + Math.abs(dy) / halfHeight)
      : 1 / Math.sqrt((dx / halfWidth) ** 2 + (dy / halfHeight) ** 2);
    return { x: node.x + dx * scale, y: node.y + dy * scale };
  }

  function connectPoints(start, end, active) {
    if (start.x === end.x && start.y === end.y) return;
    const connector = document.createElementNS("http://www.w3.org/2000/svg", "line");
    connector.setAttribute("x1", String(start.x));
    connector.setAttribute("y1", String(start.y));
    connector.setAttribute("x2", String(end.x));
    connector.setAttribute("y2", String(end.y));
    connector.setAttribute("class", "tree-connector" + (active ? " active" : ""));
    linesSvg.appendChild(connector);
  }

  function connect(source, target, active) {
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    connectPoints(edgePoint(source, dx, dy), edgePoint(target, -dx, -dy), active);
  }

  function connectGrid(parent, parentButton, bounds, isOnSelectedPath) {
    const children = getNodeChildren(parent.id);
    if (!children.length) return;
    const parentCenter = nodeCenter(parentButton, bounds);
    children.forEach(function (child, index) {
      const button = branchesLayer.querySelector('[data-node-id="' + child.id + '"]');
      if (!button || button.classList.contains("is-folded-away") || getComputedStyle(button).display === "none") return;
      const center = nodeCenter(button, bounds);
      connect(parentCenter, center, isOnSelectedPath(child.id));
    });
  }

  function drawConnections() {
    const bounds = mapStage.getBoundingClientRect();
    const width = mapStage.offsetWidth;
    const height = mapStage.offsetHeight;
    linesSvg.setAttribute("width", String(width));
    linesSvg.setAttribute("height", String(height));
    linesSvg.setAttribute("viewBox", "0 0 " + width + " " + height);
    linesSvg.replaceChildren();

    const rootButton = mapStage.querySelector('[data-node-id="home"]');
    if (!rootButton) return;
    function isOnSelectedPath(id) {
      let current = nodeIndex.get(selectedId);
      while (current) {
        if (current.id === id) return true;
        current = nodeIndex.get(current.parentId);
      }
      return false;
    }
    nodeIndex.forEach(function (node) {
      if (node.id === "home" || !node.parentId) return;
      const parentNode = nodeIndex.get(node.parentId);
      if (parentNode && parentNode.childLayout === "grid") return;
      const childButton = branchesLayer.querySelector('[data-node-id="' + node.id + '"]');
      const parentButton = node.parentId === "home"
        ? rootButton
        : branchesLayer.querySelector('[data-node-id="' + node.parentId + '"]');
      if (!childButton || !parentButton || childButton.classList.contains("is-folded-away") || parentButton.classList.contains("is-folded-away")) return;
      if (collapsedBranches.has(node.parentId)) return;
      connect(nodeCenter(parentButton, bounds), nodeCenter(childButton, bounds), isOnSelectedPath(node.id));
    });

    nodeIndex.forEach(function (node) {
      if (node.childLayout !== "grid" || collapsedBranches.has(node.id)) return;
      const parentButton = branchesLayer.querySelector('[data-node-id="' + node.id + '"]');
      if (!parentButton || parentButton.classList.contains("is-folded-away") || getComputedStyle(parentButton).display === "none") return;
      connectGrid(node, parentButton, bounds, isOnSelectedPath);
    });
  }

  function applyCollapseState() {
    const rootCollapsed = collapsedBranches.has("home");
    const rootButton = mapStage.querySelector('[data-node-id="home"]');
    if (rootButton) {
      rootButton.classList.toggle("is-branch-collapsed", rootCollapsed);
      rootButton.title = rootCollapsed ? "전체 가지가 접혔어요. 더블 클릭 또는 우클릭으로 펼치기" : "더블 클릭 또는 우클릭으로 전체 가지 접기";
      rootButton.setAttribute("aria-label", rootButton.title);
    }
    const mobileRootButton = mobileList.querySelector('.mobile-home-node[data-node-id="home"]');
    if (mobileRootButton) {
      mobileRootButton.classList.toggle("is-branch-collapsed", rootCollapsed);
      mobileRootButton.title = rootButton ? rootButton.title : "전체 가지 접기 또는 펼치기";
      mobileRootButton.setAttribute("aria-label", mobileRootButton.title);
    }

    const hiddenByAncestor = new Set();
    if (rootCollapsed) hiddenByAncestor.add("home");
    nodeIndex.forEach(function (node) {
      if (node.id === "home") return;
      const hidden = hiddenByAncestor.has(node.parentId);
      const hasChildren = getNodeChildren(node).length > 0;
      const branchCollapsed = hasChildren && collapsedBranches.has(node.id);
      const nodeCollapsed = !hasChildren && collapsedLeaves.has(node.id);
      const desktopButton = branchesLayer.querySelector('[data-node-id="' + node.id + '"]');
      if (desktopButton) {
        desktopButton.classList.toggle("is-folded-away", hidden);
        desktopButton.classList.toggle("is-branch-collapsed", branchCollapsed);
        desktopButton.classList.toggle("is-node-collapsed", nodeCollapsed);
        desktopButton.title = hasChildren
          ? (branchCollapsed ? node.title + " 가지가 접혔어요. 더블 클릭 또는 우클릭으로 펼치기" : "더블 클릭 또는 우클릭으로 " + node.title + "의 하위 노드 접기")
          : (nodeCollapsed ? node.title + " 노드가 접혔어요. 더블 클릭 또는 우클릭으로 펼치기" : "더블 클릭 또는 우클릭으로 이 노드 접기");
        desktopButton.setAttribute("aria-label", desktopButton.title);
      }

      const mobileButton = mobileList.querySelector('.mobile-topic-node[data-node-id="' + node.id + '"], .mobile-category-overview[data-node-id="' + node.id + '"]');
      if (mobileButton) {
        mobileButton.classList.toggle("is-folded-away", hidden);
        mobileButton.classList.toggle("is-branch-collapsed", branchCollapsed);
        mobileButton.classList.toggle("is-node-collapsed", nodeCollapsed);
        mobileButton.title = desktopButton ? desktopButton.title : node.title;
        mobileButton.setAttribute("aria-label", mobileButton.title);
      }

      const mobileCategory = mobileList.querySelector('.mobile-category[data-category-id="' + node.id + '"]');
      if (mobileCategory) {
        mobileCategory.classList.toggle("is-folded-away", hidden);
        mobileCategory.classList.toggle("is-branch-collapsed", branchCollapsed);
        mobileCategory.open = !hidden && !branchCollapsed;
      }
      const childList = mobileList.querySelector('.mobile-topic-list[data-parent-node-id="' + node.id + '"]');
      if (childList) childList.classList.toggle("is-folded-away", hidden || branchCollapsed || nodeCollapsed);
      if (hidden || branchCollapsed || nodeCollapsed) hiddenByAncestor.add(node.id);
    });

    requestAnimationFrame(drawConnections);
  }

  function clearPendingClick(id) {
    const timer = pendingClicks.get(id);
    if (timer) window.clearTimeout(timer);
    pendingClicks.delete(id);
  }

  function scheduleNodeClick(id) {
    if (pendingClicks.has(id)) {
      clearPendingClick(id);
      return;
    }
    const timer = window.setTimeout(function () {
      pendingClicks.delete(id);
      selectNode(id, { openDetail: true });
    }, 240);
    pendingClicks.set(id, timer);
  }

  function toggleNodeCollapse(id) {
    const node = nodeIndex.get(id);
    if (!node) return;
    const hasChildren = getNodeChildren(node).length > 0;
    const collapsedSet = id === "home" || hasChildren ? collapsedBranches : collapsedLeaves;
    if (collapsedSet.has(id)) collapsedSet.delete(id);
    else collapsedSet.add(id);
    selectedId = id;
    closeDetail();
    applyCollapseState();
    updateActiveNodeClasses(node);
  }

  function selectNode(id, options) {
    const node = nodeIndex.get(id);
    if (!node) return;
    let revealed = false;
    if (["root", "browse"].includes(node.reviewType)) revealed = collapsedBranches.delete(id) || revealed;
    let parentId = node.parentId;
    while (parentId) {
      revealed = collapsedBranches.delete(parentId) || revealed;
      const parent = nodeIndex.get(parentId);
      if (!parent) break;
      const mobileParent = mobileList.querySelector('.mobile-category[data-category-id="' + parent.id + '"]');
      if (mobileParent) mobileParent.open = true;
      parentId = parent.parentId;
    }
    revealed = collapsedLeaves.delete(id) || revealed;
    const mobileSelectedCategory = mobileList.querySelector('.mobile-category[data-category-id="' + id + '"]');
    if (mobileSelectedCategory) mobileSelectedCategory.open = true;
    if (revealed) applyCollapseState();
    selectedId = id;
    if (!node.reviewType && id !== "home") lastInformationNodeId = id;
    if (node.reviewType !== "browse") editingReviewId = null;
    updateActiveNodeClasses(node);
    updateDetail(node);
    if (!(options && options.skipReviewLoad)) {
      if (node.reviewType === "browse") loadReviewPage(node, 0);
    }
    requestAnimationFrame(drawConnections);
    if (options && options.openDetail) {
      detailCard.classList.add("is-open");
      detailCard.setAttribute("aria-hidden", "false");
    }
  }

  function closeDetail() {
    detailCard.classList.remove("is-open");
    detailCard.setAttribute("aria-hidden", "true");
  }

  function updateActiveNodeClasses(node) {
    const parentIds = new Set();
    let parent = node;
    while (parent && parent.parentId) {
      parentIds.add(parent.parentId);
      parent = nodeIndex.get(parent.parentId);
    }
    document.querySelectorAll(".map-node[data-node-id]").forEach(function (button) {
      const active = button.dataset.nodeId === node.id;
      const parentActive = parentIds.has(button.dataset.nodeId);
      button.classList.toggle("is-selected", active);
      button.classList.toggle("is-branch-active", parentActive);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function updateDetail(node) {
    const isRoot = node.id === "home";
    const isReviewNode = Boolean(node.reviewType);
    detailCard.classList.toggle("is-review-detail", isReviewNode);
    const title = document.getElementById("detail-title");
    const summary = document.getElementById("detail-summary");
    const breadcrumb = document.getElementById("breadcrumb");
    const number = document.getElementById("detail-number");
    const content = document.getElementById("detail-content");
    const source = document.getElementById("detail-source");
    const updated = document.getElementById("detail-updated");
    const articlesPanel = detailCard.querySelector(".articles-panel");
    const detailMeta = detailCard.querySelector(".detail-meta");
    const detailFootnote = detailCard.querySelector(".detail-footnote");
    const path = getNodePath(node);
    const children = getNodeChildren(node);

    if (deleteChildNodeButton) {
      deleteChildNodeButton.hidden = !(isWriter && currentUser && node.custom && node.authorId === currentUser.id);
    }

    articlesPanel.hidden = isReviewNode;
    detailMeta.hidden = isReviewNode;
    detailFootnote.hidden = isReviewNode;

    title.textContent = node.title;
    summary.textContent = node.summary || "확인된 안내를 출처와 함께 정리해 주세요.";
    number.textContent = node.number || "00";
    breadcrumb.replaceChildren();
    const homeCrumb = document.createElement("span");
    homeCrumb.textContent = "정보 지도";
    breadcrumb.appendChild(homeCrumb);
    (isRoot ? [{ title: "홈" }] : path).forEach(function (crumb) {
      const slash = document.createElement("span");
      slash.textContent = "/";
      const crumbLabel = document.createElement("span");
      crumbLabel.textContent = crumb.title;
      breadcrumb.append(slash, crumbLabel);
    });

    content.replaceChildren();
    if (node.reviewType === "item") {
      addContentBlock(content, "학생 후기", node.reviewRecord.body);
    } else if (node.reviewType === "browse") {
      const description = document.createElement("p");
      description.className = "detail-description";
      description.textContent = node.summary;
      content.appendChild(description);
      const state = reviewPageState.get(node.id);
      if (state) {
        if (state.message) addContentBlock(content, "후기 목록", state.message);
        if (state.rows && state.rows.length) {
          const heading = document.createElement("div");
          heading.className = "content-label";
          heading.textContent = "최근 공개 후기";
          content.appendChild(heading);
          const list = document.createElement("div");
          list.className = "review-browse-list";
          state.rows.forEach(function (review) {
            list.appendChild(makeReviewStatusCard(review, false));
          });
          content.appendChild(list);
        }
        if (state.hasMore) {
          const moreButton = document.createElement("button");
          moreButton.type = "button";
          moreButton.className = "review-more-button";
          moreButton.dataset.reviewMore = String(state.nextOffset || state.rows.length);
          moreButton.textContent = state.isLoadingMore ? "불러오는 중…" : "후기 더 보기";
          moreButton.disabled = Boolean(state.isLoadingMore);
          content.appendChild(moreButton);
        }
      }
    } else if (isRoot || node.kind === "category") {
      const description = document.createElement("p");
      description.className = "detail-description";
      description.textContent = node.overview || node.summary;
      content.appendChild(description);
    } else {
      addContentBlock(content, "안내", node.guidance || "확인된 안내와 출처를 여기에 추가해 주세요.");
    }
    if (children.length) {
      const heading = document.createElement("div");
      heading.className = "content-label";
      heading.textContent = node.reviewType === "root"
        ? "후기·참여 안내"
        : (node.reviewType === "browse" ? "후기 둘러보기" : (isRoot ? "정보 주제" : "하위 정보"));
      content.appendChild(heading);
      const items = document.createElement("div");
      items.className = "detail-topic-list";
      children.forEach(function (child) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "detail-topic-link map-node";
        item.dataset.nodeId = child.id;
        const itemTitle = document.createElement("span");
        itemTitle.textContent = child.title;
        const arrow = document.createElement("span");
        arrow.textContent = "↗";
        arrow.setAttribute("aria-hidden", "true");
        item.append(itemTitle, arrow);
        items.appendChild(item);
      });
      content.appendChild(items);
    }
    if (node.reviewType === "browse") {
      const writeHeading = document.createElement("div");
      writeHeading.className = "content-label review-write-heading";
      writeHeading.textContent = "짧은 후기 쓰기";
      content.appendChild(writeHeading);
      content.appendChild(reviewWriteTemplate.content.cloneNode(true));
      renderReviewWritePanel();
    }

    let sourceEntries = [];
    const sourceOwners = path.slice().reverse();
    for (const owner of sourceOwners) {
      if (Array.isArray(owner.sources) && owner.sources.length) { sourceEntries = owner.sources; break; }
      if (owner.sourceUrl) { sourceEntries = [{ label: "출처 페이지", url: owner.sourceUrl }]; break; }
    }
    const validSources = sourceEntries.map(function (item) {
      return { label: item.label || "출처 페이지", url: safeHttpUrl(item.url || item.sourceUrl) };
    }).filter(function (item) { return Boolean(item.url); });
    if (isReviewNode) {
      source.textContent = "";
      updated.textContent = "";
    } else if (validSources.length) {
      const links = document.createDocumentFragment();
      validSources.forEach(function (item, index) {
        if (index) links.appendChild(document.createTextNode(" · "));
        const link = document.createElement("a");
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = item.label + " ↗";
        links.appendChild(link);
      });
      source.replaceChildren(links);
    } else {
      source.textContent = "공식 자료를 확인한 뒤 링크를 추가해 주세요.";
    }
    if (!isReviewNode) {
      updated.textContent = (!isRoot && node.updatedAt) || path.slice().reverse().map(function (item) { return item.updatedAt; }).find(Boolean) || info.updatedAt || "등록 전";
    }
    resetArticleEditor();
    resetChildNodeEditor();
    if (!isReviewNode) loadArticles(node.id);
  }

  function showToast(message) {
    if (!appToast) return;
    appToast.textContent = message;
    appToast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { appToast.hidden = true; }, 5200);
  }

  function formatArticleDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "날짜 미정";
    return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" }).format(date);
  }

  function safeHttpUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    } catch (error) {
      return "";
    }
  }

  function setArticleMessage(message) {
    articleList.replaceChildren();
    const note = document.createElement("p");
    note.className = "article-empty";
    note.textContent = message;
    articleList.appendChild(note);
    articleCount.textContent = "0";
  }

  function renderArticles(articles) {
    currentArticles = articles || [];
    articleList.replaceChildren();
    articleCount.textContent = String(currentArticles.length);
    if (!currentArticles.length) {
      setArticleMessage(supabaseClient ? "아직 등록된 안내가 없어요." : "온라인 글 기능을 연결하면 등록된 안내가 여기에 보여요.");
      return;
    }

    currentArticles.forEach(function (article) {
      const card = document.createElement("article");
      card.className = "article-card" + (article.published ? "" : " is-draft");
      const heading = document.createElement("div");
      heading.className = "article-card-heading";
      const title = document.createElement("h4");
      title.textContent = article.title;
      heading.appendChild(title);
      if (!article.published) {
        const draft = document.createElement("span");
        draft.className = "article-draft-label";
        draft.textContent = "기존 비공개";
        draft.title = "이전 비공개 글입니다. 수정 후 저장하면 공개됩니다.";
        heading.appendChild(draft);
      }
      const body = document.createElement("p");
      body.className = "article-card-body";
      body.textContent = article.body;
      const meta = document.createElement("p");
      meta.className = "article-card-meta";
      meta.textContent = "마지막 수정 " + formatArticleDate(article.updated_at || article.created_at);
      card.append(heading, body, meta);
      const sourceUrl = safeHttpUrl(article.source_url);
      if (sourceUrl) {
        const sourceLink = document.createElement("a");
        sourceLink.className = "article-source-link";
        sourceLink.href = sourceUrl;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        sourceLink.textContent = "출처 열기 ↗";
        card.appendChild(sourceLink);
      }
      if (isWriter && currentUser && article.author_id === currentUser.id) {
        const actions = document.createElement("div");
        actions.className = "article-card-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.dataset.articleAction = "edit";
        edit.dataset.articleId = article.id;
        edit.textContent = "수정";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.dataset.articleAction = "delete";
        remove.dataset.articleId = article.id;
        remove.textContent = "삭제";
        actions.append(edit, remove);
        card.appendChild(actions);
      }
      articleList.appendChild(card);
    });
  }

  async function loadArticles(nodeId) {
    const loadToken = ++articleLoadToken;
    if (!supabaseClient) {
      setArticleMessage("온라인 글 기능을 연결하면 등록된 안내가 여기에 보여요.");
      return;
    }
    articleList.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "article-empty";
    loading.textContent = "안내를 불러오는 중이에요…";
    articleList.appendChild(loading);
    articleCount.textContent = "…";

    const result = await supabaseClient
      .from("school_articles")
      .select("id,node_id,title,body,source_url,published,author_id,created_at,updated_at")
      .eq("node_id", nodeId)
      .order("updated_at", { ascending: false });
    if (loadToken !== articleLoadToken || selectedId !== nodeId) return;
    if (result.error) {
      setArticleMessage("안내를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.");
      return;
    }
    renderArticles(result.data || []);
  }

  function reviewStatusLabel(status) {
    return ({ draft: "임시 저장", published: "공개" })[status] || "상태 확인 중";
  }

  function getReviewNodeTitle(nodeId) {
    const node = nodeIndex.get(nodeId);
    return node ? node.title : "정보 노드";
  }

  function setReviewContainerMessage(container, message) {
    if (!container) return;
    container.replaceChildren();
    const note = document.createElement("p");
    note.className = "review-inline-message";
    note.textContent = message;
    container.appendChild(note);
  }

  function refreshReviewNodeOptions() {
    const select = document.getElementById("review-node");
    if (!select) return;
    const previousValue = select.value;
    const options = Array.from(nodeIndex.values()).filter(function (node) {
      return node.id !== "home" && !node.reviewType;
    });
    select.replaceChildren();
    options.forEach(function (node) {
      const option = document.createElement("option");
      option.value = node.id;
      option.textContent = node.title;
      select.appendChild(option);
    });
    const fallback = nodeIndex.has(lastInformationNodeId) && !nodeIndex.get(lastInformationNodeId).reviewType
      ? lastInformationNodeId
      : (options[0] ? options[0].id : "school");
    select.value = options.some(function (node) { return node.id === previousValue; }) ? previousValue : fallback;
  }

  function renderReviewWritePanel() {
    const loginPrompt = document.getElementById("review-login-prompt");
    const form = document.getElementById("review-form");
    if (!form || !loginPrompt) return;
    loginPrompt.hidden = Boolean(isWriter);
    form.hidden = !isWriter;
    if (isWriter) refreshReviewNodeOptions();
    updateReviewCounters();
    renderMyReviews();
  }

  function makeReviewStatusCard(review, showStatus, actions) {
    const card = document.createElement("article");
    card.className = "student-review-card";
    const top = document.createElement("div");
    top.className = "student-review-card-top";
    const nodeLabel = document.createElement("span");
    nodeLabel.className = "student-review-node-label";
    nodeLabel.textContent = getReviewNodeTitle(review.node_id);
    top.appendChild(nodeLabel);
    if (showStatus) {
      const status = document.createElement("span");
      status.className = "review-status review-status-" + review.status;
      status.textContent = reviewStatusLabel(review.status);
      top.appendChild(status);
    }
    const title = document.createElement("h3");
    title.textContent = review.title || "제목 없는 임시 후기";
    const body = document.createElement("p");
    body.className = "student-review-body";
    body.textContent = review.body || "아직 작성한 내용이 없어요.";
    const date = document.createElement("p");
    date.className = "student-review-meta";
    date.textContent = formatArticleDate(review.updated_at || review.created_at);
    card.append(top, title, body, date);
    if (actions) card.appendChild(actions);
    return card;
  }

  function renderMyReviews() {
    const container = document.getElementById("my-review-list");
    if (!container) return;
    if (!currentUser || !isWriter) {
      setReviewContainerMessage(container, "Google 로그인 후 작성한 후기 상태를 여기서 확인할 수 있어요.");
      return;
    }
    if (myReviewMessage) {
      setReviewContainerMessage(container, myReviewMessage);
      return;
    }
    container.replaceChildren();
    if (!currentStudentReviews.length) {
      setReviewContainerMessage(container, "아직 작성한 후기가 없어요.");
      return;
    }
    currentStudentReviews.forEach(function (review) {
      let actions = null;
      if (review.status === "draft") {
        actions = document.createElement("div");
        actions.className = "review-card-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "review-text-button";
        edit.dataset.reviewEdit = review.id;
        edit.textContent = "이어서 작성";
        actions.appendChild(edit);
      }
      container.appendChild(makeReviewStatusCard(review, true, actions));
    });
  }

  async function loadMyReviews() {
    const loadToken = ++myReviewLoadToken;
    currentStudentReviews = [];
    myReviewMessage = "";
    if (!currentUser || !isWriter || !supabaseClient) {
      renderMyReviews();
      return;
    }
    const result = await supabaseClient.rpc("get_my_student_reviews");
    if (loadToken !== myReviewLoadToken) return;
    if (result.error) {
      const missingSetup = ["42P01", "PGRST205", "PGRST202"].includes(result.error.code);
      myReviewMessage = missingSetup
        ? "후기 저장 기능을 켜려면 Supabase 후기 설정을 적용해 주세요."
        : "내 후기 상태를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.";
      renderMyReviews();
      return;
    }
    currentStudentReviews = result.data || [];
    renderMyReviews();
  }

  function updateReviewCounters() {
    const title = document.getElementById("review-title");
    const body = document.getElementById("review-body");
    const titleCount = document.getElementById("review-title-count");
    const bodyCount = document.getElementById("review-body-count");
    if (title && titleCount) titleCount.textContent = String(title.value.length);
    if (body && bodyCount) bodyCount.textContent = String(body.value.length);
  }

  function openReviewEditor(review) {
    if (!currentUser || !isWriter) {
      showToast("후기를 쓰려면 Google 로그인을 해 주세요.");
      loginButton.focus();
      return;
    }
    const form = document.getElementById("review-form");
    const title = document.getElementById("review-title");
    const body = document.getElementById("review-body");
    const nodeSelect = document.getElementById("review-node");
    if (!form || !title || !body || !nodeSelect) return;
    editingReviewId = review ? review.id : null;
    nodeSelect.value = review ? review.node_id : lastInformationNodeId;
    title.value = review ? review.title : "";
    body.value = review ? review.body : "";
    updateReviewCounters();
    const preview = document.getElementById("review-preview");
    if (preview) preview.hidden = true;
    title.focus();
  }

  function showReviewPreview() {
    const nodeSelect = document.getElementById("review-node");
    const titleInput = document.getElementById("review-title");
    const bodyInput = document.getElementById("review-body");
    const preview = document.getElementById("review-preview");
    if (!nodeSelect || !titleInput || !bodyInput || !preview) return;
    preview.replaceChildren();
    const label = document.createElement("p");
    label.className = "review-preview-label";
    label.textContent = "미리보기 · " + getReviewNodeTitle(nodeSelect.value);
    const heading = document.createElement("h4");
    heading.textContent = titleInput.value.trim() || "제목이 여기에 표시돼요";
    const paragraph = document.createElement("p");
    paragraph.textContent = bodyInput.value.trim() || "후기 내용이 여기에 표시돼요";
    preview.append(label, heading, paragraph);
    preview.hidden = false;
  }

  async function saveStudentReview(status) {
    if (!currentUser || !isWriter || !supabaseClient) {
      showToast("후기를 저장하려면 Supabase에 연결된 Google 로그인이 필요해요.");
      return;
    }
    const form = document.getElementById("review-form");
    const nodeSelect = document.getElementById("review-node");
    const titleInput = document.getElementById("review-title");
    const bodyInput = document.getElementById("review-body");
    if (!form || !nodeSelect || !titleInput || !bodyInput) return;
    const title = titleInput.value.trim();
    const body = bodyInput.value.trim();
    if (status === "published" && (!title || !body)) {
      showToast("후기를 등록하려면 제목과 본문을 입력해 주세요.");
      (!title ? titleInput : bodyInput).focus();
      return;
    }
    const payload = { node_id: nodeSelect.value, title: title, body: body, status: status };
    const saveButton = status === "draft"
      ? document.getElementById("review-save-draft-button")
      : form.querySelector('[type="submit"]');
    if (saveButton) saveButton.disabled = true;
    let result;
    if (editingReviewId) {
      result = await supabaseClient.from("student_reviews").update(payload).eq("id", editingReviewId).select("id").single();
    } else {
      result = await supabaseClient.from("student_reviews").insert(payload).select("id").single();
    }
    if (saveButton) saveButton.disabled = false;
    if (result.error) {
      console.error("Student review save failed", {
        code: result.error.code,
        message: result.error.message,
        details: result.error.details,
        hint: result.error.hint,
        status: status,
        editingReviewId: editingReviewId
      });
      if (["42P01", "PGRST205"].includes(result.error.code)) showToast("후기 테이블을 준비해야 해요. Supabase 후기 설정을 실행해 주세요.");
      else if (result.error.code === "42501") showToast("후기 저장 권한을 확인하지 못했어요. Google 로그인과 RLS 설정을 확인해 주세요.");
      else if (["42703", "PGRST204"].includes(result.error.code)) showToast("Supabase 후기 테이블이 이전 구조예요. 최신 후기 설정 SQL을 실행해 주세요.");
      else if (result.error.code === "23514") showToast("후기 입력값을 저장할 수 없어요. 제목과 본문 길이를 확인해 주세요.");
      else showToast("후기를 저장하지 못했어요 (" + (result.error.code || "오류 코드 없음") + "). 다시 시도해 주세요.");
      return;
    }
    if (status === "draft") {
      editingReviewId = result.data && result.data.id ? result.data.id : editingReviewId;
      showToast("후기를 임시 저장했어요. 이어서 작성한 뒤 등록할 수 있어요.");
    } else {
      editingReviewId = null;
      form.reset();
      updateReviewCounters();
      const preview = document.getElementById("review-preview");
      if (preview) preview.hidden = true;
      showToast("후기를 바로 공개했어요.");
    }
    await loadMyReviews();
    if (status === "published" && selectedId === reviewBrowseId) {
      await loadReviewPage(nodeIndex.get(reviewBrowseId), 0);
    }
  }

  async function loadReviewPage(parentNode, offset) {
    const parentId = parentNode.id;
    const loadToken = ++reviewGraphLoadToken;
    const previousState = reviewPageState.get(parentId);
    const isLoadingMore = offset > 0;
    const existingRows = isLoadingMore && previousState ? previousState.rows || [] : [];
    reviewPageState.set(parentId, {
      message: isLoadingMore ? "추가 후기를 불러오는 중이에요…" : "공개 후기를 불러오는 중이에요…",
      rows: existingRows,
      hasMore: isLoadingMore && Boolean(previousState && previousState.hasMore),
      nextOffset: offset,
      isLoadingMore: isLoadingMore
    });
    if (selectedId === parentId) updateDetail(parentNode);
    if (!supabaseClient) {
      reviewPageState.set(parentId, { message: "후기를 불러오려면 Supabase 연결이 필요해요.", rows: existingRows, hasMore: false });
      if (selectedId === parentId) updateDetail(parentNode);
      return;
    }
    const result = await supabaseClient
      .from("student_reviews")
      .select("id,node_id,title,body,created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .range(offset, offset + 5);
    if (loadToken !== reviewGraphLoadToken) return;
    if (result.error) {
      const missingTable = ["42P01", "PGRST205"].includes(result.error.code);
      reviewPageState.set(parentId, {
        message: missingTable
          ? "후기 테이블이 준비되지 않았어요. 관리자에게 Supabase 후기 설정 실행을 요청해 주세요."
          : "후기를 불러오지 못했어요. Supabase 권한을 확인해 주세요.",
        rows: existingRows,
        hasMore: isLoadingMore && Boolean(previousState && previousState.hasMore),
        nextOffset: offset
      });
      if (selectedId === parentId) updateDetail(nodeIndex.get(parentId));
      return;
    }
    const rows = result.data || [];
    const shownRows = rows.slice(0, 5);
    const accumulatedRows = existingRows.concat(shownRows);
    reviewPageState.set(parentId, {
      message: shownRows.length
        ? ""
        : (offset === 0 ? "아직 공개된 후기가 없어요." : "더 불러올 후기가 없어요."),
      rows: accumulatedRows,
      hasMore: rows.length > 5,
      nextOffset: offset + shownRows.length,
      isLoadingMore: false
    });
    if (selectedId === parentId) updateDetail(nodeIndex.get(parentId));
  }

  function resetArticleEditor() {
    if (!articleForm) return;
    articleForm.reset();
    articleForm.hidden = true;
    editingArticleId = null;
    const childDestinationButton = articleForm.querySelector('[data-article-destination="child"]');
    if (childDestinationButton) childDestinationButton.hidden = false;
    setArticleDestination("");
    if (writerTools) writerTools.hidden = !isWriter;
  }

  function setArticleDestination(destination) {
    if (articleDestinationInput) articleDestinationInput.value = destination;
    articleDestinationButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.articleDestination === destination));
    });
    if (articleSaveButton) {
      articleSaveButton.disabled = !destination;
      articleSaveButton.textContent = destination === "description"
        ? (editingArticleId ? "노드 설명 수정" : "노드 설명에 추가")
        : (destination === "child" ? "하위 노드로 추가" : "위치 선택 후 추가");
    }
    if (articleDestinationNote) {
      articleDestinationNote.textContent = destination === "description"
        ? "현재 노드의 ‘등록된 안내’에 글을 공개합니다."
        : (destination === "child"
          ? "제목은 하위 노드 이름, 내용은 노드 안내로 저장해 지도에 바로 추가합니다."
          : "추가할 위치를 먼저 선택해 주세요.");
    }
  }

  function resetChildNodeEditor() {
    if (!childNodeForm) return;
    childNodeForm.reset();
    childNodeForm.hidden = true;
    childNodeParentId = null;
    if (writerTools) writerTools.hidden = !isWriter;
  }

  function openArticleEditor(article) {
    if (!currentUser) {
      showToast("글을 쓰려면 Google 로그인을 해 주세요.");
      return;
    }
    if (!isWriter) {
      showToast("Google 계정으로 로그인하면 바로 글을 쓸 수 있어요.");
      return;
    }
    resetChildNodeEditor();
    editingArticleId = article ? article.id : null;
    document.getElementById("article-title").value = article ? article.title : "";
    document.getElementById("article-body").value = article ? article.body : "";
    document.getElementById("article-source").value = article ? (article.source_url || "") : "";
    const childDestinationButton = articleForm.querySelector('[data-article-destination="child"]');
    if (childDestinationButton) childDestinationButton.hidden = Boolean(article);
    setArticleDestination(article ? "description" : "");
    writerTools.hidden = true;
    articleForm.hidden = false;
    document.getElementById("article-title").focus();
  }

  function openChildNodeEditor() {
    if (!currentUser) {
      showToast("하위 노드를 추가하려면 Google 로그인을 해 주세요.");
      return;
    }
    if (!isWriter) {
      showToast("Google 계정으로 로그인하면 바로 하위 노드를 추가할 수 있어요.");
      return;
    }
    const parent = nodeIndex.get(selectedId);
    if (!parent) return;
    resetArticleEditor();
    childNodeParentId = parent.id;
    childNodeParentLabel.textContent = "상위 노드: " + parent.title;
    writerTools.hidden = true;
    childNodeForm.hidden = false;
    document.getElementById("child-node-title").focus();
  }

  async function loadCustomMapNodes(preferredSelectionId) {
    if (!supabaseClient) return false;
    const loadToken = ++customNodeLoadToken;
    const result = await supabaseClient
      .from("school_map_nodes")
      .select("id,parent_node_id,title,summary,guidance,source_url,author_id,created_at")
      .order("created_at", { ascending: true });
    if (loadToken !== customNodeLoadToken) return false;
    if (result.error) {
      customMapNodes = [];
      renderTree();
      applyCollapseState();
      refreshReviewNodeOptions();
      const nextId = nodeIndex.has(selectedId) ? selectedId : "home";
      selectNode(nextId);
      const missingTable = result.error.code === "42P01" || result.error.code === "PGRST205";
      if (!missingTable) showToast("추가 노드를 불러오지 못했어요. Supabase 권한을 확인해 주세요.");
      return false;
    }
    customMapNodes = result.data || [];
    renderTree();
    applyCollapseState();
    refreshReviewNodeOptions();
    const nextId = preferredSelectionId && nodeIndex.has(preferredSelectionId)
      ? preferredSelectionId
      : (nodeIndex.has(selectedId) ? selectedId : "home");
    selectNode(nextId);
    return true;
  }

  function setSignedInUser(user) {
    currentUser = user || null;
    isWriter = Boolean(user && isGoogleUser);
    if (authUserLabel) {
      authUserLabel.textContent = user ? (user.email || "로그인됨") : "";
      authUserLabel.hidden = !user;
    }
    loginButton.hidden = Boolean(user);
    logoutButton.hidden = !user;
    writerTools.hidden = !isWriter;
    if (!isWriter) {
      articleForm.hidden = true;
      editingArticleId = null;
      childNodeForm.hidden = true;
      childNodeParentId = null;
      editingReviewId = null;
    }
  }

  let authStateToken = 0;
  async function handleAuthSession(session) {
    const token = ++authStateToken;
    const user = session && session.user ? session.user : null;
    if (!user) {
      isGoogleUser = false;
      setSignedInUser(null);
      await loadCustomMapNodes();
      if (token !== authStateToken) return;
      await loadMyReviews();
      return;
    }
    const result = await supabaseClient.rpc("is_google_authenticated_user");
    if (token !== authStateToken) return;
    isGoogleUser = !result.error && result.data === true;
    setSignedInUser(user);
    await loadCustomMapNodes();
    if (token !== authStateToken) return;
    await loadMyReviews();
    if (result.error) showToast("로그인은 됐지만 Google 계정 확인에 실패했어요. 다시 로그인해 주세요.");
    else if (!isGoogleUser) showToast("글을 쓰려면 Google 계정으로 로그인해 주세요.");
  }

  function initializeBackend() {
    const hasConfig = Boolean(supabaseConfig.url && supabaseConfig.anonKey);
    if (!hasConfig || !window.supabase || typeof window.supabase.createClient !== "function") {
      loginButton.addEventListener("click", function () {
        showToast("Google 로그인을 사용하려면 Supabase 설정을 확인해 주세요.");
      });
      logoutButton.hidden = true;
      writerTools.hidden = true;
      loadMyReviews();
      return;
    }

    supabaseClient = window.supabase.createClient(supabaseConfig.url, supabaseConfig.anonKey);
    loginButton.addEventListener("click", async function () {
      if (window.location.protocol === "file:") {
        showToast("Google 로그인은 localhost 또는 HTTPS 주소에서 열어야 해요.");
        return;
      }
      const result = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.href,
          queryParams: { prompt: "select_account" }
        }
      });
      if (result.error) showToast("로그인 화면을 열지 못했어요. OAuth 설정을 확인해 주세요.");
    });
    logoutButton.addEventListener("click", async function () {
      const result = await supabaseClient.auth.signOut();
      if (result.error) showToast("로그아웃하지 못했어요. 다시 시도해 주세요.");
      else showToast("로그아웃했어요.");
    });
    supabaseClient.auth.onAuthStateChange(function (_event, session) {
      window.setTimeout(function () { handleAuthSession(session); }, 0);
    });
    supabaseClient.auth.getSession().then(function (result) {
      if (result.error) showToast("로그인 상태를 확인하지 못했어요.");
      else handleAuthSession(result.data.session);
    });
  }

  newArticleButton.addEventListener("click", function () { openArticleEditor(null); });
  articleForm.addEventListener("click", function (event) {
    const choice = event.target.closest("[data-article-destination]");
    if (!choice || choice.hidden) return;
    setArticleDestination(choice.dataset.articleDestination);
  });
  document.getElementById("cancel-article-button").addEventListener("click", resetArticleEditor);
  newChildNodeButton.addEventListener("click", openChildNodeEditor);
  document.getElementById("cancel-child-node-button").addEventListener("click", resetChildNodeEditor);
  childNodeForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!currentUser) {
      showToast("하위 노드를 추가하려면 Google 로그인을 해 주세요.");
      return;
    }
    if (!isWriter) {
      showToast("Google 계정으로 로그인하면 바로 하위 노드를 추가할 수 있어요.");
      return;
    }
    if (!supabaseClient || !childNodeParentId) return;
    const title = document.getElementById("child-node-title").value.trim();
    const summary = document.getElementById("child-node-summary").value.trim();
    const guidance = document.getElementById("child-node-guidance").value.trim();
    const source = document.getElementById("child-node-source").value.trim();
    const sourceUrl = source ? safeHttpUrl(source) : null;
    if (!title || !summary) {
      showToast("하위 노드 이름과 짧은 설명을 입력해 주세요.");
      return;
    }
    if (source && !sourceUrl) {
      showToast("출처 링크는 http 또는 https 주소를 입력해 주세요.");
      return;
    }
    const payload = {
      parent_node_id: childNodeParentId,
      title: title,
      summary: summary,
      guidance: guidance,
      source_url: sourceUrl
    };
    const saveButton = childNodeForm.querySelector('[type="submit"]');
    saveButton.disabled = true;
    const result = await supabaseClient.from("school_map_nodes").insert(payload).select("id").single();
    saveButton.disabled = false;
    if (result.error) {
      console.error("School map child-node insert failed", {
        code: result.error.code,
        message: result.error.message,
        details: result.error.details,
        hint: result.error.hint
      });
      const missingTable = result.error.code === "42P01" || result.error.code === "PGRST205";
      if (missingTable) showToast("하위 노드 테이블이 아직 없어요. Supabase SQL Editor에서 20261112_add_school_map_nodes.sql을 실행해 주세요.");
      else if (result.error.code === "42501") showToast("글쓰기 권한을 확인하지 못했어요. Google 로그인과 설정을 확인해 주세요.");
      else if (result.error.code === "23503") showToast("선택한 상위 노드를 Supabase가 아직 인식하지 못해요. 최신 하위 노드 설정 SQL을 실행해 주세요.");
      else if (["42703", "PGRST204"].includes(result.error.code)) showToast("Supabase 하위 노드 테이블이 이전 구조예요. 최신 하위 노드 설정 SQL을 실행해 주세요.");
      else showToast("하위 노드를 저장하지 못했어요 (" + (result.error.code || "오류 코드 없음") + "). 다시 시도해 주세요.");
      return;
    }
    childNodeForm.hidden = true;
    childNodeParentId = null;
    showToast("하위 노드를 추가했어요.");
    await loadCustomMapNodes(result.data && result.data.id);
  });
  articleForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!currentUser) {
      showToast("글을 쓰려면 Google 로그인을 해 주세요.");
      return;
    }
    if (!isWriter) {
      showToast("Google 계정으로 로그인하면 바로 글을 쓸 수 있어요.");
      return;
    }
    if (!supabaseClient) return;
    const destination = articleDestinationInput.value;
    if (destination !== "description" && destination !== "child") {
      showToast("노드 설명과 하위 노드 중 추가할 위치를 선택해 주세요.");
      return;
    }
    const isEditingArticle = Boolean(editingArticleId);
    if (isEditingArticle && destination !== "description") {
      showToast("기존 안내 글은 노드 설명에서 수정할 수 있어요.");
      return;
    }
    const title = document.getElementById("article-title").value.trim();
    const body = document.getElementById("article-body").value.trim();
    const source = document.getElementById("article-source").value.trim();
    const sourceUrl = source ? safeHttpUrl(source) : null;
    if (source && !sourceUrl) {
      showToast("출처 링크는 http 또는 https 주소를 입력해 주세요.");
      return;
    }
    const submissionButtons = [articleSaveButton].concat(articleDestinationButtons);
    submissionButtons.forEach(function (button) { button.disabled = true; });
    if (destination === "child") {
      if (title.length > 100) {
        submissionButtons.forEach(function (button) { button.disabled = false; });
        showToast("하위 노드 이름은 100자까지 입력할 수 있어요.");
        document.getElementById("article-title").focus();
        return;
      }
      const normalizedBody = body.replace(/\s+/g, " ").trim();
      const summary = normalizedBody.length > 180
        ? normalizedBody.slice(0, 179).trimEnd() + "…"
        : normalizedBody;
      const parentNodeId = selectedId;
      const childPayload = {
        parent_node_id: parentNodeId,
        title: title,
        summary: summary,
        guidance: body,
        source_url: sourceUrl || null
      };
      const childResult = await supabaseClient.from("school_map_nodes").insert(childPayload).select("id").single();
      if (childResult.error) {
        console.error("School map child-node insert failed", {
          code: childResult.error.code,
          message: childResult.error.message,
          details: childResult.error.details,
          hint: childResult.error.hint
        });
        submissionButtons.forEach(function (button) { button.disabled = false; });
        articleSaveButton.disabled = !articleDestinationInput.value;
        if (["42P01", "PGRST205"].includes(childResult.error.code)) showToast("하위 노드 테이블이 준비되지 않았어요. Supabase의 노드 설정을 확인해 주세요.");
        else if (childResult.error.code === "42501") showToast("하위 노드 저장 권한을 확인하지 못했어요. Google 로그인 설정을 확인해 주세요.");
        else if (childResult.error.code === "23503") showToast("선택한 상위 노드를 Supabase가 아직 인식하지 못해요. 최신 하위 노드 설정 SQL을 실행해 주세요.");
        else if (["42703", "PGRST204"].includes(childResult.error.code)) showToast("Supabase 하위 노드 테이블이 이전 구조예요. 최신 하위 노드 설정 SQL을 실행해 주세요.");
        else showToast("하위 노드를 저장하지 못했어요 (" + (childResult.error.code || "오류 코드 없음") + "). 다시 시도해 주세요.");
        return;
      }
      resetArticleEditor();
      showToast("하위 노드를 추가해 지도에 바로 반영했어요.");
      await loadCustomMapNodes(childResult.data && childResult.data.id);
      return;
    }
    const payload = {
      node_id: selectedId,
      title: title,
      body: body,
      source_url: sourceUrl,
      published: true
    };
    let result;
    if (editingArticleId) {
      result = await supabaseClient.from("school_articles").update(payload).eq("id", editingArticleId);
    } else {
      payload.author_id = currentUser.id;
      result = await supabaseClient.from("school_articles").insert(payload);
    }
    if (result.error) {
      submissionButtons.forEach(function (button) { button.disabled = false; });
      articleSaveButton.disabled = !articleDestinationInput.value;
      if (result.error.code === "42501") showToast("글쓰기 권한을 확인하지 못했어요. Google 로그인과 설정을 확인해 주세요.");
      else showToast("저장하지 못했어요. 권한과 연결 설정을 확인해 주세요.");
      return;
    }
    resetArticleEditor();
    showToast(isEditingArticle ? "노드 설명을 수정해 공개했어요." : "노드 설명에 안내를 추가했어요.");
    await loadArticles(selectedId);
  });

  articleList.addEventListener("click", async function (event) {
    const button = event.target.closest("[data-article-action]");
    if (!button || !isWriter) return;
    const article = currentArticles.find(function (item) { return item.id === button.dataset.articleId; });
    if (!article) return;
    if (button.dataset.articleAction === "edit") {
      openArticleEditor(article);
      return;
    }
    if (button.dataset.articleAction === "delete" && window.confirm("이 안내 글을 삭제할까요?")) {
      const result = await supabaseClient.from("school_articles").delete().eq("id", article.id);
      if (result.error) showToast("삭제하지 못했어요. 권한과 연결 설정을 확인해 주세요.");
      else {
        showToast("안내를 삭제했어요.");
        loadArticles(selectedId);
      }
    }
  });

  deleteChildNodeButton.addEventListener("click", async function () {
    const node = nodeIndex.get(selectedId);
    if (!isWriter || !currentUser || !node || !node.custom || node.authorId !== currentUser.id) return;
    if (!window.confirm("‘" + node.title + "’ 하위 노드를 삭제할까요? 다른 하위 노드나 안내·후기가 연결되어 있으면 먼저 정리해야 합니다.")) return;

    deleteChildNodeButton.disabled = true;
    const result = await supabaseClient
      .from("school_map_nodes")
      .delete()
      .eq("id", node.id)
      .eq("author_id", currentUser.id)
      .select("id")
      .maybeSingle();
    deleteChildNodeButton.disabled = false;

    if (result.error) {
      console.error("School map child-node delete failed", {
        code: result.error.code,
        message: result.error.message,
        details: result.error.details,
        hint: result.error.hint
      });
      if (result.error.code === "42501") showToast("Supabase에서 하위 노드 삭제 권한 SQL을 먼저 실행해 주세요.");
      else if (result.error.code === "23503") showToast("하위 노드나 글·후기가 연결되어 있어요. 연결된 항목을 먼저 삭제해 주세요.");
      else if (["42P01", "PGRST205"].includes(result.error.code)) showToast("Supabase에서 하위 노드 삭제 설정 SQL을 먼저 실행해 주세요.");
      else showToast("하위 노드를 삭제하지 못했어요 (" + (result.error.code || "오류 코드 없음") + "). 다시 시도해 주세요.");
      return;
    }
    if (!result.data) {
      showToast("본인이 만든 하위 노드만 삭제할 수 있어요.");
      return;
    }

    showToast("하위 노드를 삭제했어요.");
    await loadCustomMapNodes(node.parentId);
  });

  detailCard.addEventListener("input", function (event) {
    if (event.target.id === "review-title" || event.target.id === "review-body") updateReviewCounters();
  });
  detailCard.addEventListener("submit", function (event) {
    if (event.target.id !== "review-form") return;
    event.preventDefault();
    saveStudentReview("published");
  });
  detailCard.addEventListener("click", function (event) {
    const reviewMoreButton = event.target.closest("[data-review-more]");
    if (reviewMoreButton) {
      const browseNode = nodeIndex.get(reviewBrowseId);
      if (browseNode) loadReviewPage(browseNode, Number(reviewMoreButton.dataset.reviewMore) || 0);
      return;
    }
    const loginPrompt = event.target.closest("[data-review-login]");
    if (loginPrompt) {
      loginButton.click();
      return;
    }
    if (event.target.closest("[data-review-preview]")) {
      showReviewPreview();
      return;
    }
    if (event.target.closest("#review-save-draft-button")) {
      saveStudentReview("draft");
      return;
    }
    const editButton = event.target.closest("[data-review-edit]");
    if (editButton) {
      const review = currentStudentReviews.find(function (item) { return item.id === editButton.dataset.reviewEdit; });
      if (review) openReviewEditor(review);
      return;
    }
  });

  function addContentBlock(container, label, text) {
    const labelElement = document.createElement("div");
    labelElement.className = "content-label";
    labelElement.textContent = label;
    const block = document.createElement("div");
    block.className = "guidance-block";
    const icon = document.createElement("span");
    icon.className = "guidance-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "✦";
    const copy = document.createElement("p");
    copy.textContent = text;
    block.append(icon, copy);
    container.append(labelElement, block);
  }

  function getSearchableNodes() {
    const results = [];
    nodeIndex.forEach(function (node) {
      if (node.id === "home") return;
      const path = getNodePath(node);
      const pathLabel = path.map(function (item) { return item.title; }).join(" · ");
      results.push({
        node: node,
        category: pathLabel,
        searchable: [node.title, node.subtitle, node.summary, node.guidance, pathLabel].filter(Boolean).join(" ")
      });
    });
    return results;
  }

  function updateSearch() {
    const query = searchInput.value.trim().toLocaleLowerCase("ko");
    searchResults.replaceChildren();
    searchResults.hidden = !query;
    searchInput.setAttribute("aria-expanded", query ? "true" : "false");
    const searchable = getSearchableNodes();
    const matches = query ? searchable.filter(function (entry) { return entry.searchable.toLocaleLowerCase("ko").includes(query); }) : [];
    const matchingIds = new Set();
    matches.forEach(function (entry) {
      getNodePath(entry.node).forEach(function (node) { matchingIds.add(node.id); });
    });

    document.querySelectorAll(".map-node[data-node-id]").forEach(function (button) {
      const id = button.dataset.nodeId;
      button.classList.toggle("is-dimmed", Boolean(query && id !== "home" && !matchingIds.has(id)));
    });

    if (!query) return;
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "search-empty";
      empty.textContent = "검색 결과가 없어요. 다른 단어를 입력해 보세요.";
      searchResults.appendChild(empty);
      return;
    }

    matches.slice(0, 8).forEach(function (entry) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "search-option";
      option.setAttribute("role", "option");
      option.dataset.nodeId = entry.node.id;
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = entry.node.title;
      const category = document.createElement("small");
      category.textContent = entry.category;
      copy.append(title, category);
      const arrow = document.createElement("span");
      arrow.className = "search-option-arrow";
      arrow.textContent = "↗";
      option.append(copy, arrow);
      searchResults.appendChild(option);
    });
  }

  function setTheme(theme, persist) {
    const isNight = theme === "night";
    document.documentElement.dataset.theme = isNight ? "night" : "day";
    themeButton.setAttribute("aria-pressed", isNight ? "true" : "false");
    themeButton.setAttribute("aria-label", isNight ? "낮 모드로 전환" : "밤 모드로 전환");
    themeLabel.textContent = isNight ? "낮 모드" : "밤 모드";
    themeIcon.textContent = isNight ? "☀" : "☾";
    document.querySelector('meta[name="theme-color"]').content = isNight ? "#08182a" : "#f5f7f2";
    if (persist) {
      try { localStorage.setItem("seohyun-info-theme", isNight ? "night" : "day"); } catch (error) { /* Storage can be disabled for local files. */ }
    }
  }

  explorerLayout.addEventListener("click", function (event) {
    const mapNode = event.target.closest(".root-node, .category-node, .topic-node");
    if (suppressedDragClick && mapNode && mapNode.dataset.nodeId === suppressedDragClick) {
      event.preventDefault();
      suppressedDragClick = null;
      window.clearTimeout(suppressedDragClickTimer);
      return;
    }
    const button = event.target.closest("[data-node-id]");
    if (!button) return;
    scheduleNodeClick(button.dataset.nodeId);
  });

  explorerLayout.addEventListener("dblclick", function (event) {
    const button = event.target.closest("[data-node-id]");
    if (!button) return;
    event.preventDefault();
    clearPendingClick(button.dataset.nodeId);
    toggleNodeCollapse(button.dataset.nodeId);
  });

  explorerLayout.addEventListener("contextmenu", function (event) {
    const button = event.target.closest("[data-node-id]");
    if (!button) return;
    event.preventDefault();
    clearPendingClick(button.dataset.nodeId);
    toggleNodeCollapse(button.dataset.nodeId);
  });
  detailClose.addEventListener("click", closeDetail);

  mapViewport.addEventListener("wheel", function (event) {
    event.preventDefault();
    let delta = event.deltaY;
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
    if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= mapViewport.clientHeight;
    setMapZoom(mapZoom * Math.exp(-delta * 0.001), event.clientX, event.clientY);
  }, { passive: false });
  mapViewport.addEventListener("pointerdown", function (event) {
    if (event.pointerType !== "mouse" || event.button !== 0 || event.isPrimary === false) return;
    window.clearTimeout(suppressedDragClickTimer);
    suppressedDragClick = null;
    const node = event.target.closest(".root-node, .category-node, .topic-node");
    mapPan = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPanOffsetX: mapPanOffsetX,
      startPanOffsetY: mapPanOffsetY,
      nodeId: node && node.dataset.nodeId,
      moved: false
    };
  });
  window.addEventListener("pointermove", function (event) {
    if (!mapPan || event.pointerId !== mapPan.pointerId) return;
    const deltaX = event.clientX - mapPan.startX;
    const deltaY = event.clientY - mapPan.startY;
    if (!mapPan.moved && Math.hypot(deltaX, deltaY) < 4) return;
    if (!mapPan.moved && mapPan.nodeId) clearPendingClick(mapPan.nodeId);
    mapPan.moved = true;
    mapViewport.classList.add("is-panning");
    mapPanOffsetX = mapPan.startPanOffsetX + deltaX;
    mapPanOffsetY = mapPan.startPanOffsetY + deltaY;
    syncMapZoomLayout();
    const selection = window.getSelection();
    if (selection && selection.rangeCount) selection.removeAllRanges();
    event.preventDefault();
  });
  function finishMapPan(event) {
    if (!mapPan || event.pointerId !== mapPan.pointerId) return;
    const finishedPan = mapPan;
    mapPan = null;
    mapViewport.classList.remove("is-panning");
    if (event.type === "pointerup" && finishedPan.moved && finishedPan.nodeId) {
      suppressedDragClick = finishedPan.nodeId;
      suppressedDragClickTimer = window.setTimeout(function () { suppressedDragClick = null; }, 400);
    }
  }
  window.addEventListener("pointerup", finishMapPan);
  window.addEventListener("pointercancel", finishMapPan);
  window.addEventListener("blur", function () {
    mapPan = null;
    mapViewport.classList.remove("is-panning");
  });
  mapZoomOut.addEventListener("click", function () { setMapZoom(mapZoom / 1.15); });
  mapZoomIn.addEventListener("click", function () { setMapZoom(mapZoom * 1.15); });
  mapZoomReset.addEventListener("click", function () {
    mapPanOffsetX = 0;
    mapPanOffsetY = 0;
    setMapZoom(1);
    syncMapZoomLayout();
    mapViewport.scrollLeft = 0;
    mapViewport.scrollTop = 0;
  });

  searchInput.addEventListener("input", updateSearch);
  searchResults.addEventListener("click", function (event) {
    const option = event.target.closest("[data-node-id]");
    if (!option) return;
    selectNode(option.dataset.nodeId, { openDetail: true });
    searchInput.value = "";
    updateSearch();
    searchInput.blur();
  });

  themeButton.addEventListener("click", function () {
    setTheme(document.documentElement.dataset.theme === "night" ? "day" : "night", true);
  });

  document.addEventListener("click", function (event) {
    if (!event.target.closest(".search-wrap")) {
      searchResults.hidden = true;
      searchInput.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === "Escape" && document.activeElement === searchInput) {
      searchInput.value = "";
      updateSearch();
      searchInput.blur();
    } else if (event.key === "Escape" && detailCard.classList.contains("is-open")) {
      closeDetail();
    }
  });

  themeButton.setAttribute("aria-pressed", "false");
  let storedTheme = "day";
  try {
    storedTheme = localStorage.getItem("seohyun-info-theme") || "day";
  } catch (error) { /* Storage can be disabled for local files. */ }
  setTheme(storedTheme, false);
  window.addEventListener("resize", function () {
    updateGraphLayout();
    requestAnimationFrame(drawConnections);
  });
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      updateGraphLayout();
      requestAnimationFrame(drawConnections);
    }).observe(mapViewport);
  }

  renderTree();
  applyCollapseState();
  refreshReviewNodeOptions();
  selectNode("home");
  initializeBackend();
})();
