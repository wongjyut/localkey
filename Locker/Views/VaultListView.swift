import SwiftUI

struct VaultListView: View {
    @Environment(VaultStore.self) private var store
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @Environment(\.dynamicTypeSize) private var typeSize

    @State private var searchText: String = ""
    @State private var selectedCategory: VaultCategory? = nil
    @State private var showingAddSheet: Bool = false
    @State private var editingItem: VaultItem? = nil
    @State private var pendingDeletion: VaultItem?
    @State private var showingSettings: Bool = false
    @FocusState private var isSearchFocused: Bool

    private var query: String {
        searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    private var filteredItems: [VaultItem] {
        let query = self.query
        return store.items
            .filter { item in
                if let cat = selectedCategory, item.category != cat {
                    return false
                }
                guard !query.isEmpty else { return true }
                return item.title.lowercased().contains(query)
                    || item.username.lowercased().contains(query)
                    || item.secondaryContact.lowercased().contains(query)
                    || item.notes.lowercased().contains(query)
            }
            .sorted { lhs, rhs in
                if lhs.isPinned != rhs.isPinned {
                    return lhs.isPinned && !rhs.isPinned
                }
                return lhs.updatedAt > rhs.updatedAt
            }
    }

    var body: some View {
        let results = filteredItems
        let pinned = results.prefix(while: \.isPinned)
        let remaining = results.dropFirst(pinned.count)

        let compactSearch = isSearchFocused && (verticalSizeClass == .compact || typeSize.isAccessibilitySize)
        NavigationStack {
            VStack(spacing: 0) {
                if !compactSearch { header }
                if !store.items.isEmpty || !searchText.isEmpty {
                    searchField
                    if !compactSearch { filters }
                }

                if results.isEmpty {
                    emptyStateView
                } else {
                    List {
                        if !pinned.isEmpty {
                            sectionTitle("置顶", pinned: true)
                            rows(pinned)
                        }
                        if !remaining.isEmpty {
                            if !pinned.isEmpty {
                                sectionTitle("其他记录")
                            }
                            rows(remaining)
                        }
                    }
                    .listStyle(.plain)
                    .environment(\.defaultMinListRowHeight, 36)
                    .scrollContentBackground(.hidden)
                    .scrollDismissesKeyboard(.interactively)
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if !compactSearch && (!results.isEmpty || !query.isEmpty) {
                    addButton
                }
            }
            .background {
                LockerTokens.surface.ignoresSafeArea()
                LinearGradient(colors: [LockerTokens.brand.opacity(0.09), .clear],
                               startPoint: .topLeading, endPoint: UnitPoint(x: 0.12, y: 0.26))
                    .ignoresSafeArea()
            }
            .toolbar(.hidden, for: .navigationBar)
            .alert("删除「\(pendingDeletion?.title ?? "")」？", isPresented: Binding(
                get: { pendingDeletion != nil },
                set: { if !$0 { pendingDeletion = nil } }
            ), presenting: pendingDeletion) { item in
                Button("删除", role: .destructive) {
                    withAnimation { store.deleteItem(item) }
                }
                Button("取消", role: .cancel) {}
            } message: { _ in
                Text("此操作无法撤销。")
            }
            .sheet(isPresented: $showingAddSheet) {
                ItemDetailSheet(mode: .add, initialCategory: selectedCategory ?? .email) { category in
                    searchText = ""
                    if selectedCategory != nil { selectedCategory = category }
                }
            }
            .sheet(item: $editingItem) { item in
                ItemDetailSheet(mode: .edit(item))
            }
            .sheet(isPresented: $showingSettings) {
                SettingsSheet()
            }
        }
    }

    private var header: some View {
        HStack(spacing: 2) {
            Text("密码库")
                .font(.largeTitle.bold())
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            Button {
                store.lock()
            } label: {
                Image(systemName: "lock")
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel("立即锁定")

            Button {
                isSearchFocused = false
                showingSettings = true
            } label: {
                Image(systemName: "gearshape")
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel("设置与备份")
        }
        .font(.title3)
        .buttonStyle(.plain)
        .padding(.leading, LockerTokens.pageInset)
        .padding(.trailing, LockerTokens.pageInset - 10)
        .padding(.top, 4)
        .padding(.bottom, 12)
    }

    private var searchField: some View {
        HStack(spacing: 9) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(LockerTokens.textSecondary)
            TextField("搜索名称或账号", text: $searchText,
                      prompt: Text("搜索名称或账号").foregroundColor(LockerTokens.textSecondary))
                .font(.callout)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($isSearchFocused)
                .submitLabel(.search)
                .onSubmit { isSearchFocused = false }
                .frame(minHeight: 44)

            if !searchText.isEmpty {
                Button {
                    searchText = ""
                    isSearchFocused = true
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundStyle(LockerTokens.textSecondary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("清除搜索")
            }
        }
        .padding(.leading, 13)
        .padding(.trailing, searchText.isEmpty ? 13 : 0)
        .background(LockerTokens.surfaceElevated, in: RoundedRectangle(cornerRadius: 13))
        .padding(.horizontal, LockerTokens.pageInset)
    }

    private var filters: some View {
        ViewThatFits(in: .horizontal) {
            categoryTabs
            ScrollView(.horizontal, showsIndicators: false) {
                categoryTabs
            }
        }
        .padding(.top, 6)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(LockerTokens.hairline)
                .frame(height: 0.5)
                .padding(.horizontal, LockerTokens.pageInset)
        }
    }

    private var categoryTabs: some View {
        HStack(spacing: 0) {
            categoryTab(nil)
            ForEach(VaultCategory.allCases) { category in
                Spacer(minLength: typeSize >= .xxLarge ? 18 : 4)
                categoryTab(category)
            }
        }
        .padding(.horizontal, LockerTokens.pageInset - 7)
    }

    private func categoryTab(_ category: VaultCategory?) -> some View {
        let isSelected = selectedCategory == category
        let count = category.map { filter in store.items.filter { $0.category == filter }.count } ?? store.items.count
        return Button {
            selectedCategory = isSelected ? nil : category
        } label: {
            Text(category?.rawValue ?? "全部")
                .font(.subheadline.weight(isSelected ? .semibold : .medium))
                .foregroundStyle(isSelected ? LockerTokens.accent : LockerTokens.textSecondary)
                .fixedSize()
                .frame(minWidth: 44, minHeight: 46)
                .contentShape(Rectangle())
                .overlay(alignment: .bottom) {
                    if isSelected {
                        Capsule().fill(LockerTokens.accent).frame(width: 25, height: 3)
                    }
                }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityValue("\(count) 条记录")
    }

    private func sectionTitle(_ title: String, pinned: Bool = false) -> some View {
        HStack(spacing: 5) {
            if pinned {
                Image(systemName: "pin.fill")
                    .accessibilityHidden(true)
            }
            Text(title)
        }
        .font(.footnote.weight(.medium))
        .foregroundStyle(LockerTokens.textSecondary)
        .accessibilityAddTraits(.isHeader)
        .padding(.top, 8)
        .frame(minHeight: 36)
        .listRowInsets(EdgeInsets(top: 0, leading: LockerTokens.pageInset, bottom: 0, trailing: 0))
        .listRowSeparator(.hidden)
        .listRowBackground(Color.clear)
    }

    private func rows(_ items: ArraySlice<VaultItem>) -> some View {
        ForEach(items) { item in
            VaultCardRow(item: item) {
                isSearchFocused = false
                editingItem = item
            }
            .overlay(alignment: .bottom) {
                if item.id != items.last?.id {
                    Rectangle()
                        .fill(LockerTokens.hairline)
                        .frame(height: 0.5)
                        .padding(.leading, 53)
                        .padding(.trailing, 7)
                }
            }
            .listRowInsets(EdgeInsets(top: 0, leading: LockerTokens.pageInset, bottom: 0, trailing: LockerTokens.pageInset - 7))
            .listRowSeparator(.hidden)
            .listRowBackground(Color.clear)
            .swipeActions(edge: .leading, allowsFullSwipe: true) {
                Button {
                    withAnimation { store.togglePin(item) }
                } label: {
                    Label(item.isPinned ? "取消置顶" : "置顶", systemImage: item.isPinned ? "pin.slash" : "pin")
                }
                .tint(LockerTokens.brand)
            }
            .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                Button {
                    isSearchFocused = false
                    pendingDeletion = item
                } label: {
                    Label("删除", systemImage: "trash")
                }
                .tint(.red)
            }
        }
    }

    private var addButton: some View {
        Button {
            showingAddSheet = true
        } label: {
            Image(systemName: "plus")
                .font(.system(size: 23, weight: .medium))
                .foregroundStyle(.white)
                .frame(width: 54, height: 54)
                .background(LockerTokens.brand, in: Circle())
                .shadow(color: LockerTokens.brand.opacity(0.25), radius: 8, y: 4)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("添加记录")
        .padding(.trailing, LockerTokens.pageInset)
        .padding(.vertical, 6)
        .frame(maxWidth: .infinity, alignment: .trailing)
        .background {
            LinearGradient(colors: [LockerTokens.surface.opacity(0), LockerTokens.surface],
                           startPoint: .top, endPoint: UnitPoint(x: 0.5, y: 0.25))
                .ignoresSafeArea(edges: .bottom)
        }
    }

    private var emptyStateView: some View {
        ContentUnavailableView {
            if store.items.isEmpty {
                Label("密码库还是空的", systemImage: "key.horizontal")
            } else if query.isEmpty {
                Label("「\(selectedCategory?.rawValue ?? "全部")」暂无记录", systemImage: "folder")
            } else {
                Label("没有匹配的记录", systemImage: "magnifyingglass")
            }
        } description: {
            if store.items.isEmpty {
                Text("添加第一条记录后，就能在这里直接复制账号和密码。")
            } else if !query.isEmpty {
                Text(selectedCategory == nil ? "试试其他名称或账号。" : "正在「\(selectedCategory?.rawValue ?? "")」中搜索，试试切换到「全部」。")
            }
        } actions: {
            if query.isEmpty {
                Button {
                    isSearchFocused = false
                    showingAddSheet = true
                } label: {
                    Label("添加记录", systemImage: "plus")
                        .font(.subheadline.weight(.semibold))
                }
                .buttonStyle(RamsButtonStyle(role: .primaryCTA))
                .padding(.top, 4)
            }

        }
    }
}


#if DEBUG
#Preview {
    VaultListView()
        .environment(VaultStore.previewUnlocked)
        .environment(ClipboardService())
}
#endif
