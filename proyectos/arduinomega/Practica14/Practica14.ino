#include <Servo.h>

Servo servoMotor;

void setup() {
  servoMotor.attach(9); // Pin 9 (PWM en Arduino Mega)
}

void loop() {
  servoMotor.write(0);
  delay(1000);
  servoMotor.write(90);
  delay(1000);
  servoMotor.write(180);
  delay(1000);
}