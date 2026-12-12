import SwiftUI

@main
struct LockerApp: App {
    @State private var store = VaultStore()
    @State private var clipboard = ClipboardService()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ZStack {
                Group {
                    if store.isUnlocked {
                        VaultListView()
                            .transition(.opacity.combined(with: .scale(scale: 0.98)))
                    } else {
                        LockScreenView()
                            .transition(.opacity)
                    }
                }
                .animation(.spring(response: 0.35, dampingFraction: 0.9), value: store.isUnlocked)

                // 后台防窥遮罩：防止系统多任务切换界面截图泄露密码
                if scenePhase != .active && store.isUnlocked {
                    Rectangle()
                        .fill(.ultraThinMaterial)
                        .ignoresSafeArea()
                        .overlay {
                            VStack(spacing: 12) {
                                Image(systemName: "lock.shield.fill")
                                    .font(.system(size: 44))
                                    .foregroundStyle(.secondary)
                                Text("Locker 已保护")
                                    .font(.headline)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .transition(.opacity)
                }
            }
            .environment(store)
            .tint(LockerTokens.accent)
            .environment(clipboard)
            .onChange(of: scenePhase) { _, newPhase in
                switch newPhase {
                case .background:
                    store.handleBackgroundTransition()
                case .active:
                    store.handleForegroundTransition()
                default:
                    break
                }
            }
        }
    }
}
