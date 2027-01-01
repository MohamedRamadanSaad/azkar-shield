package expo.modules.skyfireworks

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** One shell of the show: src/domain/fireworks.ts Burst. */
class Burst : Record {
  @Field val t: Double = 0.0
  @Field val x: Double = 0.5
  @Field val y: Double = 0.3
  @Field val kind: String = "peony"
  @Field val a: String = "#ffffff"
  @Field val b: String = "#ffffff"
  @Field val r: Double = 120.0
  @Field val s: Double = 1.0
}

/** The fireworks of a celebration. See [SkyView]. */
class SkyFireworksModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SkyFireworks")

    View(SkyView::class) {
      Prop("plan") { view: SkyView, plan: List<Burst> -> view.begin(plan) }
      OnViewDestroys { view: SkyView -> view.end() }
    }
  }
}
