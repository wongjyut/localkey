import SwiftUI

enum ItemDetailMode: Identifiable {
    case add
    case edit(VaultItem)

    var id: String {
        switch self {
        case .add: return "add"
        case .edit(let item): return item.id.uuidString
        }
    }
}

struct ItemDetailSheet: View {
    let mode: ItemDetailMode
    var initialCategory: VaultCategory = .email
    var onAdded: ((VaultCategory) -> Void)?
    @FocusState private var focus: Field?
    private enum Field { case title, username, password }

    @Environment(VaultStore.self) private var store
    @Environment(ClipboardService.self) private var clipboard
    @Environment(\.dismiss) private var dismiss

    @State private var title: String = ""
    @State private var category: VaultCategory = .email
    @State private var username: String = ""
    @State private var password: String = ""
    @State private var secondaryContact: String = ""
    @State private var url: String = ""
    @State private var notes: String = ""
    @State private var isPinned: Bool = false

    @State private var revealPassword: Bool = false
    @State private var showGenerator: Bool = false
    @State private var genLength: Double = 16
    @State private var genUppercase: Bool = true
    @State private var genDigits: Bool = true
    @State private var genSymbols: Bool = true
    @State private var confirmDelete: Bool = false

    private var isEditing: Bool {
        if case .edit = mode { return true }
        return false
    }

    private var strength: PasswordStrength {
        PasswordGenerator.evaluate(password)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("名称（必填）") {
                    TextField("平台或服务名称，如 GitHub", text: $title)
                        .textInputAutocapitalization(.words)
                        .focused($focus, equals: .title)
                        .submitLabel(.next)
                        .onSubmit { focus = .username }
                }

                Section("账号与密码") {
                    HStack {
                        TextField("邮箱或用户名", text: $username)
                            .focused($focus, equals: .username)
                            .submitLabel(.next)
                            .onSubmit { focus = .password }
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .keyboardType(.emailAddress)

                        if !username.isEmpty {
                            Button {
                                clipboard.copy(username, tag: userTag, clearAfter: 0)
                            } label: {
                                copyIcon(userTag)
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("复制账号")
                        }
                    }

                    HStack(spacing: 10) {
                        Group {
                            if revealPassword {
                                TextField("密码", text: $password)
                            } else {
                                SecureField("密码", text: $password)
                            }
                        }
                        .font(.system(.body, design: .monospaced))
                        .focused($focus, equals: .password)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()

                        Button {
                            revealPassword.toggle()
                        } label: {
                            Image(systemName: revealPassword ? "eye.slash" : "eye")
                                .foregroundStyle(.secondary)
                                .frame(width: 44, height: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(revealPassword ? "隐藏密码" : "显示密码")

                        if !password.isEmpty {
                            Button {
                                clipboard.copy(
                                    password,
                                    tag: passTag,
                                    clearAfter: store.clipboardClearOption.rawValue
                                )
                            } label: {
                                copyIcon(passTag)
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("复制密码")
                        }
                    }

                    if !password.isEmpty {
                        VStack(alignment: .leading, spacing: 6) {
                            HStack {
                                Text("密码强度")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                Spacer()
                                Text(strength.label)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(strength.color)
                            }
                            GeometryReader { geo in
                                ZStack(alignment: .leading) {
                                    Capsule().fill(Color.primary.opacity(0.08))
                                    Capsule()
                                        .fill(strength.color)
                                        .frame(width: geo.size.width * strength.score)
                                        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: strength.score)
                                }
                            }
                            .frame(height: 5)
                        }
                        .padding(.vertical, 2)
                    }

                    DisclosureGroup("强密码生成器", isExpanded: $showGenerator) {
                        VStack(spacing: 12) {
                            HStack {
                                Text("长度：\(Int(genLength)) 位")
                                    .font(.subheadline)
                                    .monospacedDigit()
                                Slider(value: $genLength, in: 8...32, step: 1)
                            }

                            Toggle("包含大写字母 (A-Z)", isOn: $genUppercase)
                            Toggle("包含数字 (0-9)", isOn: $genDigits)
                            Toggle("包含符号 (!@#$...)", isOn: $genSymbols)

                            Button {
                                let generated = PasswordGenerator.generate(
                                    length: Int(genLength),
                                    includeUppercase: genUppercase,
                                    includeDigits: genDigits,
                                    includeSymbols: genSymbols
                                )
                                password = generated
                                revealPassword = true
                                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            } label: {
                                Label(password.isEmpty ? "生成并填入" : "生成并替换当前密码", systemImage: "dice")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.borderedProminent)
                        }
                        .padding(.vertical, 6)
                    }
                }

                Section("整理") {
                    Picker("分类", selection: $category) {
                        ForEach(VaultCategory.allCases) { category in
                            Label(category.rawValue, systemImage: category.icon).tag(category)
                        }
                    }
                    Toggle("置顶显示", isOn: $isPinned)
                }

                Section("附加信息（可选）") {
                    TextField("绑定手机 / 辅助邮箱", text: $secondaryContact)
                        .font(.system(.body, design: .monospaced))
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()

                    TextField("网址（如 https://...）", text: $url)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)

                    TextField("备注", text: $notes, axis: .vertical)
                        .lineLimit(3...6)
                }

                if case .edit(let existing) = mode {
                    Section {
                        Button(role: .destructive) {
                            confirmDelete = true
                        } label: {
                            HStack {
                                Spacer()
                                Text("删除此记录")
                                Spacer()
                            }
                        }
                        .confirmationDialog("确定删除「\(existing.title)」吗？", isPresented: $confirmDelete, titleVisibility: .visible) {
                            Button("删除", role: .destructive) {
                                store.deleteItem(existing)
                                dismiss()
                            }
                        }
                    }
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: showGenerator) { _, expanded in
                if expanded { focus = nil }
            }
            .navigationTitle(isEditing ? "编辑记录" : "添加记录")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        save()
                    }
                    .fontWeight(.semibold)
                    .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .onAppear(perform: loadInitialValues)
        }
    }

    @State private var draftID = UUID()
    private var copyID: String { isEditing ? mode.id : draftID.uuidString }
    private var userTag: String { "\(copyID)-user" }
    private var passTag: String { "\(copyID)-pass" }

    private func copyIcon(_ tag: String) -> some View {
        Image(systemName: clipboard.activeTag == tag ? "checkmark" : "doc.on.doc")
            .foregroundStyle(clipboard.activeTag == tag ? Color.green : LockerTokens.accent)
            .frame(width: 44, height: 44)
            .contentShape(Rectangle())
    }

    private func loadInitialValues() {
        if !isEditing {
            category = initialCategory
            focus = .title
        }
        if case .edit(let item) = mode {
            title = item.title
            category = item.category
            username = item.username
            password = item.password
            secondaryContact = item.secondaryContact
            url = item.url
            notes = item.notes
            isPinned = item.isPinned
        }
    }

    private func save() {
        let trimmedTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedTitle.isEmpty else { return }

        switch mode {
        case .add:
            let item = VaultItem(
                title: trimmedTitle,
                category: category,
                username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                secondaryContact: secondaryContact.trimmingCharacters(in: .whitespacesAndNewlines),
                url: url.trimmingCharacters(in: .whitespacesAndNewlines),
                notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
                isPinned: isPinned
            )
            store.addItem(item)
            onAdded?(category)
        case .edit(var existing):
            existing.title = trimmedTitle
            existing.category = category
            existing.username = username.trimmingCharacters(in: .whitespacesAndNewlines)
            existing.password = password
            existing.secondaryContact = secondaryContact.trimmingCharacters(in: .whitespacesAndNewlines)
            existing.url = url.trimmingCharacters(in: .whitespacesAndNewlines)
            existing.notes = notes.trimmingCharacters(in: .whitespacesAndNewlines)
            existing.isPinned = isPinned
            store.updateItem(existing)
        }
        dismiss()
    }
}
